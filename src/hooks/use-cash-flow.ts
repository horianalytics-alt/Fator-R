import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/use-auth';
import { buildDueDateForMonth } from '@/lib/utils';
import { format } from 'date-fns';
import { toast } from 'sonner';
import type { Client, MonthlyPaymentEntryType } from '@/lib/types';

export interface CashFlowItem {
  id: string;
  source: 'monthly_payment' | 'virtual_client_fee' | 'quick_task';
  entryType: MonthlyPaymentEntryType;
  clientId: string | null;
  clientName: string;
  clientPhone: string | null;
  clientNotes: string | null;
  clientPaymentStatus: string;
  clientObject?: Client;
  description: string;
  amount: number;
  dueDate: string;
  referenceMonth: string;
  isPaid: boolean;
  paidAt: string | null;
  isOverdue: boolean;
  notes?: string | null;
}

export interface MonthCashFlowSummary {
  allItems: CashFlowItem[];
  pendingItems: CashFlowItem[];
  paidItems: CashFlowItem[];
  clientsWithoutFee: Client[];
  totalExpected: number;
  totalReceived: number;
  totalPending: number;
  receivedMensalidades: number;
  pendingMensalidades: number;
  receivedAvulsos: number;
  pendingAvulsos: number;
  overdueCount: number;
  progressPercent: number;
  needsMigration: boolean;
}

function isMissingSchemaError(err: any): boolean {
  const code = err?.code || '';
  const msg = String(err?.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === '42703' ||
    code === 'PGRST204' ||
    code === 'PGRST205' ||
    msg.includes('monthly_payments') ||
    msg.includes('monthly_fee') ||
    msg.includes('could not find the table') ||
    msg.includes('column') && msg.includes('does not exist')
  );
}

export function useMonthCashFlow(referenceMonth: string) {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['cash-flow', user?.id, referenceMonth],
    queryFn: async (): Promise<MonthCashFlowSummary> => {
      if (!user) throw new Error('Not authenticated');

      const [clientsRes, paymentsRes, tasksRes] = await Promise.all([
        supabase
          .from('clients')
          .select('*')
          .eq('user_id', user.id)
          .order('name'),
        supabase
          .from('monthly_payments')
          .select('*')
          .eq('user_id', user.id)
          .eq('reference_month', referenceMonth),
        supabase
          .from('tasks')
          .select('*')
          .eq('user_id', user.id)
          .eq('reference_month', referenceMonth)
          .gt('amount', 0),
      ]);

      const schemaMissing =
        (clientsRes.error && isMissingSchemaError(clientsRes.error)) ||
        (paymentsRes.error && isMissingSchemaError(paymentsRes.error)) ||
        (tasksRes.error && isMissingSchemaError(tasksRes.error));

      if (schemaMissing) {
        return {
          allItems: [],
          pendingItems: [],
          paidItems: [],
          clientsWithoutFee: [],
          totalExpected: 0,
          totalReceived: 0,
          totalPending: 0,
          receivedMensalidades: 0,
          pendingMensalidades: 0,
          receivedAvulsos: 0,
          pendingAvulsos: 0,
          overdueCount: 0,
          progressPercent: 0,
          needsMigration: true,
        };
      }

      if (clientsRes.error) throw clientsRes.error;
      if (paymentsRes.error) throw paymentsRes.error;
      if (tasksRes.error) throw tasksRes.error;

      const clients = (clientsRes.data || []) as Client[];
      const clientsMap = new Map<string, Client>(clients.map((c) => [c.id, c]));
      const payments = paymentsRes.data || [];
      const tasksWithAmount = tasksRes.data || [];

      const todayStr = format(new Date(), 'yyyy-MM-dd');
      const items: CashFlowItem[] = [];
      const clientsWithMensalidadeRow = new Set<string>();

      // 1. Lançamentos já registrados na tabela monthly_payments
      for (const p of payments) {
        const client = p.client_id ? clientsMap.get(p.client_id) : undefined;
        if (p.entry_type === 'mensalidade' && p.client_id) {
          clientsWithMensalidadeRow.add(p.client_id);
        }
        const isPaid = p.status === 'pago';
        const amount = Number(p.amount) || 0;
        items.push({
          id: p.id,
          source: 'monthly_payment',
          entryType: p.entry_type,
          clientId: p.client_id,
          clientName: client?.name || 'Cliente não vinculado',
          clientPhone: client?.phone || null,
          clientNotes: client?.notes || null,
          clientPaymentStatus: client?.payment_status || 'em_dia',
          clientObject: client,
          description: p.description || 'Mensalidade Contábil',
          amount,
          dueDate: p.due_date,
          referenceMonth: p.reference_month,
          isPaid,
          paidAt: p.paid_at,
          isOverdue: !isPaid && p.due_date < todayStr,
          notes: p.notes,
        });
      }

      // 2. Mensalidades recorrentes automáticas de clientes ativos que ainda não têm registro neste mês
      const clientsWithoutFee: Client[] = [];
      for (const c of clients) {
        if (!c.is_active) continue;
        if (clientsWithMensalidadeRow.has(c.id)) continue;

        const fee = Number(c.monthly_fee) || 0;
        if (fee > 0) {
          const dueDate = buildDueDateForMonth(referenceMonth, c.fee_due_day || 10);
          items.push({
            id: `virtual-${c.id}-${referenceMonth}`,
            source: 'virtual_client_fee',
            entryType: 'mensalidade',
            clientId: c.id,
            clientName: c.name,
            clientPhone: c.phone || null,
            clientNotes: c.notes || null,
            clientPaymentStatus: c.payment_status,
            clientObject: c,
            description: 'Mensalidade Contábil',
            amount: fee,
            dueDate,
            referenceMonth,
            isPaid: false,
            paidAt: null,
            isOverdue: dueDate < todayStr,
            notes: null,
          });
        } else {
          clientsWithoutFee.push(c);
        }
      }

      // 3. Tarefas Avulsas com valor extra definido
      for (const t of tasksWithAmount) {
        const amount = Number(t.amount) || 0;
        if (amount <= 0) continue;
        const client = t.client_id ? clientsMap.get(t.client_id) : undefined;
        const isPaid = Boolean(t.is_paid);
        items.push({
          id: t.id,
          source: 'quick_task',
          entryType: 'avulso',
          clientId: t.client_id,
          clientName: client?.name || 'Cliente',
          clientPhone: client?.phone || null,
          clientNotes: client?.notes || null,
          clientPaymentStatus: client?.payment_status || 'em_dia',
          clientObject: client,
          description: t.title || t.notes || 'Tarefa Avulsa',
          amount,
          dueDate: t.due_date,
          referenceMonth: t.reference_month,
          isPaid,
          paidAt: t.paid_at,
          isOverdue: !isPaid && t.due_date < todayStr,
          notes: t.notes,
        });
      }

      // Separar e ordenar
      const pendingItems = items
        .filter((i) => !i.isPaid)
        .sort((a, b) => {
          if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
          if (a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
          return a.clientName.localeCompare(b.clientName);
        });

      const paidItems = items
        .filter((i) => i.isPaid)
        .sort((a, b) => {
          if (a.paidAt && b.paidAt) return b.paidAt.localeCompare(a.paidAt);
          return a.clientName.localeCompare(b.clientName);
        });

      const allItems = [...pendingItems, ...paidItems];

      let totalReceived = 0;
      let totalPending = 0;
      let receivedMensalidades = 0;
      let pendingMensalidades = 0;
      let receivedAvulsos = 0;
      let pendingAvulsos = 0;
      let overdueCount = 0;

      for (const item of items) {
        if (item.isPaid) {
          totalReceived += item.amount;
          if (item.entryType === 'mensalidade') {
            receivedMensalidades += item.amount;
          } else {
            receivedAvulsos += item.amount;
          }
        } else {
          totalPending += item.amount;
          if (item.isOverdue) overdueCount++;
          if (item.entryType === 'mensalidade') {
            pendingMensalidades += item.amount;
          } else {
            pendingAvulsos += item.amount;
          }
        }
      }

      const totalExpected = totalReceived + totalPending;
      const progressPercent = totalExpected > 0 ? Math.round((totalReceived / totalExpected) * 100) : 0;

      return {
        allItems,
        pendingItems,
        paidItems,
        clientsWithoutFee,
        totalExpected,
        totalReceived,
        totalPending,
        receivedMensalidades,
        pendingMensalidades,
        receivedAvulsos,
        pendingAvulsos,
        overdueCount,
        progressPercent,
        needsMigration: false,
      };
    },
    enabled: !!user,
  });
}

export function useToggleCashFlowPaid() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (item: CashFlowItem) => {
      if (!user) throw new Error('Not authenticated');
      const nextPaid = !item.isPaid;
      const nowIso = new Date().toISOString();

      if (item.source === 'quick_task') {
        const { error } = await supabase
          .from('tasks')
          .update({
            is_paid: nextPaid,
            paid_at: nextPaid ? nowIso : null,
          })
          .eq('id', item.id);
        if (error) throw error;
        return { nextPaid };
      }

      if (item.source === 'monthly_payment') {
        const { error } = await supabase
          .from('monthly_payments')
          .update({
            status: nextPaid ? 'pago' : 'pendente',
            paid_at: nextPaid ? nowIso : null,
          })
          .eq('id', item.id);
        if (error) throw error;
        return { nextPaid };
      }

      // virtual_client_fee -> cria registro no banco para este mês
      const { error } = await supabase
        .from('monthly_payments')
        .insert({
          user_id: user.id,
          client_id: item.clientId,
          reference_month: item.referenceMonth,
          description: item.description,
          entry_type: 'mensalidade',
          amount: item.amount,
          due_date: item.dueDate,
          status: nextPaid ? 'pago' : 'pendente',
          paid_at: nextPaid ? nowIso : null,
        });
      if (error) throw error;
      return { nextPaid };
    },
    onSuccess: (res, item) => {
      queryClient.invalidateQueries({ queryKey: ['cash-flow'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(
        res.nextPaid
          ? `Pagamento de ${item.clientName} confirmado!`
          : `Pagamento de ${item.clientName} marcado como pendente.`
      );
    },
    onError: (error) => {
      console.error(error);
      toast.error('Erro ao atualizar pagamento.');
    },
  });
}

export function useSaveCashFlowEntry() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (params: {
      id?: string;
      source?: 'monthly_payment' | 'virtual_client_fee' | 'quick_task';
      clientId: string;
      referenceMonth: string;
      description: string;
      entryType: MonthlyPaymentEntryType;
      amount: number;
      dueDate: string;
      isPaid: boolean;
      existingPaidAt?: string | null;
      notes?: string;
      updateClientDefault?: boolean;
    }) => {
      if (!user) throw new Error('Not authenticated');
      const nowIso = new Date().toISOString();
      const paidAt = params.isPaid ? (params.existingPaidAt || nowIso) : null;

      if (params.source === 'quick_task' && params.id) {
        const { error } = await supabase
          .from('tasks')
          .update({
            title: params.description.trim(),
            amount: params.amount,
            due_date: params.dueDate,
            reference_month: params.dueDate.substring(0, 7) + '-01',
            is_paid: params.isPaid,
            paid_at: paidAt,
            notes: params.notes?.trim() || null,
          })
          .eq('id', params.id);
        if (error) throw error;
      } else if (params.source === 'monthly_payment' && params.id) {
        const { error } = await supabase
          .from('monthly_payments')
          .update({
            client_id: params.clientId,
            description: params.description.trim(),
            entry_type: params.entryType,
            amount: params.amount,
            due_date: params.dueDate,
            status: params.isPaid ? 'pago' : 'pendente',
            paid_at: paidAt,
            notes: params.notes?.trim() || null,
          })
          .eq('id', params.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('monthly_payments')
          .insert({
            user_id: user.id,
            client_id: params.clientId,
            reference_month: params.referenceMonth,
            description: params.description.trim(),
            entry_type: params.entryType,
            amount: params.amount,
            due_date: params.dueDate,
            status: params.isPaid ? 'pago' : 'pendente',
            paid_at: paidAt,
            notes: params.notes?.trim() || null,
          });
        if (error) throw error;
      }

      if (params.updateClientDefault && params.entryType === 'mensalidade' && params.clientId) {
        const day = parseInt(params.dueDate.split('-')[2] || '10', 10);
        const { error: clientErr } = await supabase
          .from('clients')
          .update({
            monthly_fee: params.amount,
            fee_due_day: day >= 1 && day <= 31 ? day : 10,
          })
          .eq('id', params.clientId);
        if (clientErr) throw clientErr;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cash-flow'] });
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Lançamento financeiro salvo!');
    },
    onError: (error: any) => {
      console.error(error);
      if (error?.code === '23505') {
        toast.error('Este cliente já possui uma mensalidade lançada neste mês. Edite a existente.');
      } else {
        toast.error('Erro ao salvar lançamento financeiro.');
      }
    },
  });
}

export function useDeleteCashFlowEntry() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (item: CashFlowItem) => {
      if (item.source === 'monthly_payment') {
        const { error } = await supabase
          .from('monthly_payments')
          .delete()
          .eq('id', item.id);
        if (error) throw error;
      } else if (item.source === 'quick_task') {
        // Remove apenas a cobrança financeira da tarefa avulsa, preservando a tarefa
        const { error } = await supabase
          .from('tasks')
          .update({ amount: 0, is_paid: false, paid_at: null })
          .eq('id', item.id);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cash-flow'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Lançamento removido do caixa.');
    },
    onError: (error) => {
      console.error(error);
      toast.error('Erro ao remover lançamento.');
    },
  });
}

export function useQuickSetClientFee() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: { clientId: string; monthlyFee: number; feeDueDay: number }) => {
      const { error } = await supabase
        .from('clients')
        .update({
          monthly_fee: params.monthlyFee,
          fee_due_day: params.feeDueDay,
        })
        .eq('id', params.clientId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cash-flow'] });
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Mensalidade recorrente salva no cadastro do cliente!');
    },
    onError: (error) => {
      console.error(error);
      toast.error('Erro ao salvar mensalidade do cliente.');
    },
  });
}
