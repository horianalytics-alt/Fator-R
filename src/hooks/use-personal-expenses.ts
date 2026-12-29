import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/use-auth';
import { buildDueDateForMonth } from '@/lib/utils';
import { format } from 'date-fns';
import { toast } from 'sonner';
import type { PersonalExpense, PersonalExpenseTemplate } from '@/lib/types';

export interface PersonalExpenseItem {
  id: string;
  source: 'expense' | 'virtual_template';
  templateId: string | null;
  description: string;
  amount: number;
  dueDate: string;
  referenceMonth: string;
  isFixed: boolean;
  isPaid: boolean;
  paidAt: string | null;
  isOverdue: boolean;
  notes?: string | null;
}

export interface MonthPersonalExpensesSummary {
  allItems: PersonalExpenseItem[];
  pendingItems: PersonalExpenseItem[];
  paidItems: PersonalExpenseItem[];
  totalExpenses: number;
  totalPaid: number;
  totalPending: number;
  overdueCount: number;
  needsMigration: boolean;
}

export interface SavePersonalExpenseParams {
  id?: string;
  source?: 'expense' | 'virtual_template';
  templateId?: string | null;
  description: string;
  amount: number;
  dueDate: string;
  referenceMonth: string;
  isFixed: boolean;
  isPaid: boolean;
  existingPaidAt?: string | null;
  notes?: string;
  updateTemplateDefault?: boolean;
}

export interface DeletePersonalExpenseParams {
  item: PersonalExpenseItem;
  deleteRecurringTemplate?: boolean;
}

function isMissingSchemaError(err: unknown): boolean {
  const e = err as { code?: string; message?: string } | null;
  const code = e?.code || '';
  const msg = String(e?.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === '42703' ||
    code === 'PGRST204' ||
    code === 'PGRST205' ||
    msg.includes('personal_expense') ||
    msg.includes('could not find the table') ||
    (msg.includes('column') && msg.includes('does not exist'))
  );
}

function extractDueDay(dueDate: string): number {
  const day = parseInt(dueDate.split('-')[2] || '10', 10);
  return Number.isFinite(day) && day >= 1 && day <= 31 ? day : 10;
}

export function useMonthPersonalExpenses(referenceMonth: string) {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['personal-expenses', referenceMonth],
    queryFn: async (): Promise<MonthPersonalExpensesSummary> => {
      if (!user) throw new Error('Not authenticated');

      const [templatesRes, expensesRes] = await Promise.all([
        supabase
          .from('personal_expense_templates')
          .select('*')
          .eq('is_active', true)
          .order('description'),
        supabase
          .from('personal_expenses')
          .select('*')
          .eq('reference_month', referenceMonth),
      ]);

      const schemaMissing =
        (templatesRes.error && isMissingSchemaError(templatesRes.error)) ||
        (expensesRes.error && isMissingSchemaError(expensesRes.error));

      if (schemaMissing) {
        return {
          allItems: [],
          pendingItems: [],
          paidItems: [],
          totalExpenses: 0,
          totalPaid: 0,
          totalPending: 0,
          overdueCount: 0,
          needsMigration: true,
        };
      }

      if (templatesRes.error) throw templatesRes.error;
      if (expensesRes.error) throw expensesRes.error;

      const templates = (templatesRes.data || []) as PersonalExpenseTemplate[];
      const expenses = (expensesRes.data || []) as PersonalExpense[];

      const todayStr = format(new Date(), 'yyyy-MM-dd');
      const items: PersonalExpenseItem[] = [];
      const templateIdsWithRow = new Set<string>();

      // 1. Lançamentos já materializados/registrados na tabela personal_expenses
      for (const exp of expenses) {
        if (exp.template_id) {
          templateIdsWithRow.add(exp.template_id);
        }
        const isPaid = exp.status === 'pago';
        const amount = Number(exp.amount) || 0;
        items.push({
          id: exp.id,
          source: 'expense',
          templateId: exp.template_id,
          description: exp.description,
          amount,
          dueDate: exp.due_date,
          referenceMonth: exp.reference_month,
          isFixed: Boolean(exp.is_fixed),
          isPaid,
          paidAt: exp.paid_at,
          isOverdue: !isPaid && exp.due_date < todayStr,
          notes: exp.notes,
        });
      }

      // 2. Templates fixos ativos que ainda não têm registro neste mês
      for (const tpl of templates) {
        if (templateIdsWithRow.has(tpl.id)) continue;

        const dueDate = buildDueDateForMonth(referenceMonth, tpl.due_day || 10);
        const amount = Number(tpl.default_amount) || 0;
        items.push({
          id: `virtual-expense-${tpl.id}-${referenceMonth}`,
          source: 'virtual_template',
          templateId: tpl.id,
          description: tpl.description,
          amount,
          dueDate,
          referenceMonth,
          isFixed: true,
          isPaid: false,
          paidAt: null,
          isOverdue: dueDate < todayStr,
          notes: tpl.notes,
        });
      }

      // Separar e ordenar
      const pendingItems = items
        .filter((i) => !i.isPaid)
        .sort((a, b) => {
          if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
          if (a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
          return a.description.localeCompare(b.description);
        });

      const paidItems = items
        .filter((i) => i.isPaid)
        .sort((a, b) => {
          if (a.paidAt && b.paidAt) return b.paidAt.localeCompare(a.paidAt);
          if (a.paidAt !== b.paidAt) return a.paidAt ? -1 : 1;
          return a.description.localeCompare(b.description);
        });

      const allItems = [...pendingItems, ...paidItems];

      let totalPaid = 0;
      let totalPending = 0;
      let overdueCount = 0;

      for (const item of items) {
        if (item.isPaid) {
          totalPaid += item.amount;
        } else {
          totalPending += item.amount;
          if (item.isOverdue) overdueCount++;
        }
      }

      const totalExpenses = totalPaid + totalPending;

      return {
        allItems,
        pendingItems,
        paidItems,
        totalExpenses,
        totalPaid,
        totalPending,
        overdueCount,
        needsMigration: false,
      };
    },
    enabled: !!user,
  });
}

export function useTogglePersonalExpensePaid() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (item: PersonalExpenseItem) => {
      if (!user) throw new Error('Not authenticated');
      const nextPaid = !item.isPaid;
      const nowIso = new Date().toISOString();

      if (item.source === 'expense') {
        const { error } = await supabase
          .from('personal_expenses')
          .update({
            status: nextPaid ? 'pago' : 'pendente',
            paid_at: nextPaid ? nowIso : null,
          })
          .eq('id', item.id);
        if (error) throw error;
        return { nextPaid };
      }

      // virtual_template -> materializa a despesa fixa no mês atual
      const { error } = await supabase.from('personal_expenses').insert({
        user_id: user.id,
        template_id: item.templateId,
        reference_month: item.referenceMonth,
        description: item.description,
        amount: item.amount,
        due_date: item.dueDate,
        is_fixed: true,
        status: nextPaid ? 'pago' : 'pendente',
        paid_at: nextPaid ? nowIso : null,
        notes: item.notes ?? null,
      });
      if (error) throw error;
      return { nextPaid };
    },
    onSuccess: (res, item) => {
      queryClient.invalidateQueries({ queryKey: ['personal-expenses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(
        res.nextPaid
          ? `Despesa "${item.description}" marcada como paga!`
          : `Despesa "${item.description}" marcada como pendente.`
      );
    },
    onError: (error) => {
      console.error(error);
      toast.error('Erro ao atualizar status da despesa.');
    },
  });
}

export function useSavePersonalExpense() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (params: SavePersonalExpenseParams) => {
      if (!user) throw new Error('Not authenticated');
      const nowIso = new Date().toISOString();
      const description = params.description.trim();
      const notes = params.notes?.trim() || null;
      const paidAt = params.isPaid ? params.existingPaidAt || nowIso : null;
      const status = params.isPaid ? 'pago' : 'pendente';
      const dueDay = extractDueDay(params.dueDate);

      if (!params.id) {
        // Criação de nova despesa
        if (params.isFixed) {
          const { data: createdTpl, error: tplErr } = await supabase
            .from('personal_expense_templates')
            .insert({
              user_id: user.id,
              description,
              default_amount: params.amount,
              due_day: dueDay,
              is_active: true,
              notes,
            })
            .select('id')
            .single();
          if (tplErr) throw tplErr;

          const { error: expErr } = await supabase.from('personal_expenses').insert({
            user_id: user.id,
            template_id: createdTpl.id,
            reference_month: params.referenceMonth,
            description,
            amount: params.amount,
            due_date: params.dueDate,
            is_fixed: true,
            status,
            paid_at: paidAt,
            notes,
          });
          if (expErr) throw expErr;
        } else {
          const { error: expErr } = await supabase.from('personal_expenses').insert({
            user_id: user.id,
            template_id: null,
            reference_month: params.referenceMonth,
            description,
            amount: params.amount,
            due_date: params.dueDate,
            is_fixed: false,
            status,
            paid_at: paidAt,
            notes,
          });
          if (expErr) throw expErr;
        }
        return;
      }

      if (params.source === 'virtual_template') {
        // Materializa template virtual na tabela do mês mantendo is_fixed: true
        const { error: insertErr } = await supabase.from('personal_expenses').insert({
          user_id: user.id,
          template_id: params.templateId ?? null,
          reference_month: params.referenceMonth,
          description,
          amount: params.amount,
          due_date: params.dueDate,
          is_fixed: true,
          status,
          paid_at: paidAt,
          notes,
        });
        if (insertErr) throw insertErr;

        if (params.updateTemplateDefault && params.templateId) {
          const { error: tplErr } = await supabase
            .from('personal_expense_templates')
            .update({
              description,
              default_amount: params.amount,
              due_day: dueDay,
            })
            .eq('id', params.templateId);
          if (tplErr) throw tplErr;
        }
        return;
      }

      // Edição de linha já existente em personal_expenses (source === 'expense')
      let effectiveTemplateId = params.templateId ?? null;
      let createdNewTemplate = false;

      if (params.isFixed && !effectiveTemplateId) {
        const { data: createdTpl, error: tplErr } = await supabase
          .from('personal_expense_templates')
          .insert({
            user_id: user.id,
            description,
            default_amount: params.amount,
            due_day: dueDay,
            is_active: true,
            notes,
          })
          .select('id')
          .single();
        if (tplErr) throw tplErr;
        effectiveTemplateId = createdTpl.id;
        createdNewTemplate = true;
      }

      const updatedReferenceMonth = params.dueDate
        ? params.dueDate.substring(0, 7) + '-01'
        : params.referenceMonth;

      const { error: updateErr } = await supabase
        .from('personal_expenses')
        .update({
          template_id: effectiveTemplateId,
          description,
          amount: params.amount,
          due_date: params.dueDate,
          reference_month: updatedReferenceMonth,
          is_fixed: params.isFixed,
          status,
          paid_at: paidAt,
          notes,
        })
        .eq('id', params.id);
      if (updateErr) throw updateErr;

      if (params.updateTemplateDefault && effectiveTemplateId && !createdNewTemplate) {
        const { error: tplErr } = await supabase
          .from('personal_expense_templates')
          .update({
            description,
            default_amount: params.amount,
            due_day: dueDay,
          })
          .eq('id', effectiveTemplateId);
        if (tplErr) throw tplErr;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['personal-expenses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Despesa salva!');
    },
    onError: (error: unknown) => {
      console.error(error);
      const errCode = (error as { code?: string } | null)?.code;
      if (errCode === '23505') {
        toast.error('Esta despesa fixa já possui um lançamento neste mês.');
      } else {
        toast.error('Erro ao salvar despesa.');
      }
    },
  });
}

export function useDeletePersonalExpense() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: DeletePersonalExpenseParams) => {
      const { item, deleteRecurringTemplate } = params;

      if (deleteRecurringTemplate && item.templateId) {
        const { error: tplErr } = await supabase
          .from('personal_expense_templates')
          .update({ is_active: false })
          .eq('id', item.templateId);
        if (tplErr) throw tplErr;

        if (item.source === 'expense') {
          const { error: expErr } = await supabase
            .from('personal_expenses')
            .delete()
            .eq('id', item.id);
          if (expErr) throw expErr;
        }
        return;
      }

      if (item.source === 'expense') {
        const { error: expErr } = await supabase
          .from('personal_expenses')
          .delete()
          .eq('id', item.id);
        if (expErr) throw expErr;
      }
    },
    onSuccess: (_res, params) => {
      queryClient.invalidateQueries({ queryKey: ['personal-expenses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(
        params.deleteRecurringTemplate
          ? 'Despesa fixa recorrente removida.'
          : 'Despesa removida do mês.'
      );
    },
    onError: (error) => {
      console.error(error);
      toast.error('Erro ao remover despesa.');
    },
  });
}
