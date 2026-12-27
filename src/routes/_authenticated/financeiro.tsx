import { useState, useMemo } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { format, addMonths, subMonths, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  useMonthCashFlow,
  useToggleCashFlowPaid,
  useDeleteCashFlowEntry,
  useQuickSetClientFee,
  CashFlowItem,
} from '@/hooks/use-cash-flow';
import { CashFlowEntryModal } from '@/components/finance/cash-flow-entry-modal';
import { WhatsAppCobrancaModal } from '@/components/clients/whatsapp-cobranca-modal';
import { ConfirmModal } from '@/components/shared/confirm-modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { cn, formatCurrency, parseCurrencyInput } from '@/lib/utils';
import type { Client } from '@/lib/types';
import {
  Wallet,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  Check,
  Undo2,
  Pencil,
  Trash2,
  Zap,
  AlertTriangle,
  MessageCircle,
  Settings2,
} from 'lucide-react';
import { toast } from 'sonner';

export const Route = createFileRoute('/_authenticated/financeiro')({
  component: FinanceiroRoute,
});

function QuickClientFeeRow({ client }: { client: Client }) {
  const [feeStr, setFeeStr] = useState('');
  const [dueDayStr, setDueDayStr] = useState(client.fee_due_day ? String(client.fee_due_day) : '10');
  const setFeeMutation = useQuickSetClientFee();

  const handleSave = () => {
    const amount = parseCurrencyInput(feeStr);
    const day = dueDayStr.trim() === '' ? 10 : parseInt(dueDayStr, 10);
    if (amount <= 0) {
      toast.error('Informe um valor maior que zero.');
      return;
    }
    if (isNaN(day) || day < 1 || day > 31) {
      toast.error('Dia deve ser entre 1 e 31.');
      return;
    }
    setFeeMutation.mutate({
      clientId: client.id,
      monthlyFee: amount,
      feeDueDay: day,
    });
  };

  return (
    <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="min-w-0">
        <Link
          to="/clientes/$clientId"
          params={{ clientId: client.id }}
          className="font-semibold text-sm hover:underline text-foreground"
        >
          {client.name}
        </Link>
        {client.document && (
          <p className="text-xs text-muted-foreground">{client.document}</p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="w-32">
          <Input
            placeholder="Valor R$ (ex: 850,00)"
            value={feeStr}
            onChange={(e) => setFeeStr(e.target.value)}
            className="h-10 text-sm"
          />
        </div>
        <div className="w-20">
          <Input
            type="number"
            min={1}
            max={31}
            placeholder="Dia"
            value={dueDayStr}
            onChange={(e) => setDueDayStr(e.target.value)}
            className="h-10 text-sm text-center"
            title="Dia do vencimento"
          />
        </div>
        <Button
          size="sm"
          onClick={handleSave}
          disabled={setFeeMutation.isPending || !feeStr}
          className="h-10 bg-emerald-600 hover:bg-emerald-700 text-white"
        >
          Salvar
        </Button>
      </div>
    </div>
  );
}

function FinanceiroRoute() {
  const [currentMonth, setCurrentMonth] = useState<Date>(() => new Date());
  const referenceMonth = format(currentMonth, 'yyyy-MM-01');
  const monthLabel = format(currentMonth, "MMMM 'de' yyyy", { locale: ptBR });

  const { data: cashFlow, isLoading } = useMonthCashFlow(referenceMonth);
  const togglePaid = useToggleCashFlowPaid();
  const deleteEntry = useDeleteCashFlowEntry();

  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CashFlowItem | null>(null);
  const [deletingItem, setDeletingItem] = useState<CashFlowItem | null>(null);
  const [cobrancaClient, setCobrancaClient] = useState<Client | null>(null);

  const filterBySearch = (items: CashFlowItem[]) => {
    if (!search.trim()) return items;
    const term = search.toLowerCase();
    return items.filter(
      (i) =>
        i.clientName.toLowerCase().includes(term) ||
        i.description.toLowerCase().includes(term)
    );
  };

  const pendingItems = useMemo(
    () => filterBySearch(cashFlow?.pendingItems || []),
    [cashFlow?.pendingItems, search]
  );
  const paidItems = useMemo(
    () => filterBySearch(cashFlow?.paidItems || []),
    [cashFlow?.paidItems, search]
  );
  const allItems = useMemo(
    () => filterBySearch(cashFlow?.allItems || []),
    [cashFlow?.allItems, search]
  );

  const handleOpenNew = () => {
    setEditingItem(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: CashFlowItem) => {
    setEditingItem(item);
    setIsModalOpen(true);
  };

  const renderItemRow = (item: CashFlowItem) => {
    const canDelete = item.source !== 'virtual_client_fee';

    return (
      <div
        key={item.id}
        className={cn(
          'p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors',
          item.isPaid ? 'bg-muted/20' : item.isOverdue ? 'bg-destructive/5' : 'bg-card'
        )}
      >
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            {item.clientId ? (
              <Link
                to="/clientes/$clientId"
                params={{ clientId: item.clientId }}
                className="font-bold text-base hover:underline truncate max-w-[260px]"
                title={item.clientName}
              >
                {item.clientName}
              </Link>
            ) : (
              <span className="font-bold text-base">{item.clientName}</span>
            )}

            {item.entryType === 'mensalidade' ? (
              <Badge variant="outline" className="text-[11px] bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/30">
                Mensalidade
              </Badge>
            ) : item.entryType === 'avulso' ? (
              <Badge variant="outline" className="text-[11px] bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/30 gap-1">
                <Zap className="h-3 w-3 fill-current" />
                Avulsa
              </Badge>
            ) : (
              <Badge variant="outline" className="text-[11px]">
                Extra
              </Badge>
            )}

            {item.isPaid ? (
              <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-[11px]">
                Pago
              </Badge>
            ) : item.isOverdue ? (
              <Badge variant="destructive" className="text-[11px]">
                Vencido
              </Badge>
            ) : (
              <Badge variant="outline" className="bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30 text-[11px]">
                A Receber
              </Badge>
            )}
          </div>

          <div className="text-xs sm:text-sm text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>{item.description}</span>
            <span>•</span>
            <span className={cn(item.isOverdue && !item.isPaid && 'text-destructive font-semibold')}>
              Venc.: {format(parseISO(item.dueDate), 'dd/MM/yyyy')}
            </span>
            {item.isPaid && item.paidAt && (
              <>
                <span>•</span>
                <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                  Pago em {format(new Date(item.paidAt), 'dd/MM/yyyy')}
                </span>
              </>
            )}
          </div>
          {item.notes && (
            <p className="text-xs text-muted-foreground italic">Obs: {item.notes}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between md:justify-end gap-3 shrink-0">
          <div className="text-left md:text-right mr-1">
            <div
              className={cn(
                'text-lg font-bold',
                item.isPaid ? 'text-emerald-700 dark:text-emerald-400' : 'text-foreground'
              )}
            >
              {formatCurrency(item.amount)}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Botão 1 clique Pagar / Desfazer */}
            {!item.isPaid ? (
              <Button
                onClick={() => togglePaid.mutate(item)}
                disabled={togglePaid.isPending}
                className="bg-emerald-600 hover:bg-emerald-700 text-white min-h-[44px] px-4 gap-1.5 font-medium shadow-xs"
              >
                <Check className="h-4 w-4" />
                <span>Confirmar Pagamento</span>
              </Button>
            ) : (
              <Button
                variant="outline"
                onClick={() => togglePaid.mutate(item)}
                disabled={togglePaid.isPending}
                className="min-h-[44px] px-3 gap-1.5 text-xs"
                title="Marcar novamente como não pago"
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span>Desfazer</span>
              </Button>
            )}

            {/* Cobrar no WhatsApp */}
            {!item.isPaid && item.clientObject && (
              <Button
                variant="outline"
                size="icon"
                onClick={() => setCobrancaClient(item.clientObject!)}
                className="min-h-[44px] min-w-[44px] text-amber-600 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/30 border-amber-300 dark:border-amber-800"
                title="Enviar cobrança via WhatsApp"
              >
                <MessageCircle className="h-4 w-4" />
              </Button>
            )}

            {/* Editar valor / data */}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => handleOpenEdit(item)}
              className="min-h-[44px] min-w-[44px]"
              title="Editar valor ou vencimento"
            >
              <Pencil className="h-4 w-4 text-muted-foreground" />
            </Button>

            {/* Excluir lançamento */}
            {canDelete && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setDeletingItem(item)}
                className="min-h-[44px] min-w-[44px] text-destructive hover:text-destructive hover:bg-destructive/10"
                title={
                  item.source === 'quick_task'
                    ? 'Remover cobrança da tarefa avulsa'
                    : 'Excluir lançamento'
                }
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho + Seletor de Mês */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Wallet className="h-6 w-6 text-emerald-600" />
            Fluxo de Caixa e Mensalidades
          </h1>
          <p className="text-muted-foreground mt-1">
            Controle com 1 clique quem já pagou e quanto ainda falta entrar no mês.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center border rounded-lg bg-card p-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCurrentMonth((m) => subMonths(m, 1))}
              className="h-9 w-9"
              title="Mês anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="px-3 text-sm font-semibold capitalize min-w-[155px] text-center">
              {monthLabel}
            </span>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCurrentMonth((m) => addMonths(m, 1))}
              className="h-9 w-9"
              title="Próximo mês"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <Button
            onClick={handleOpenNew}
            className="bg-emerald-600 hover:bg-emerald-700 text-white min-h-[44px] px-4 gap-2 font-medium"
          >
            <Plus className="h-4 w-4" />
            Novo Lançamento
          </Button>
        </div>
      </div>

      {cashFlow?.needsMigration && (
        <Card className="border-amber-500/50 bg-amber-500/10">
          <CardContent className="p-4 flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-semibold text-amber-800 dark:text-amber-300">
                Atualização pendente no Banco de Dados (Supabase)
              </p>
              <p className="text-muted-foreground mt-1">
                Rode o script SQL de atualização no Supabase SQL Editor para criar a tabela de mensalidades e os campos de valor.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* KPIs */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="border-emerald-500/30 bg-emerald-500/5">
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-sm font-medium text-emerald-700 dark:text-emerald-400">
                <span>Quanto Entrou (Pago)</span>
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div className="text-3xl font-bold text-emerald-700 dark:text-emerald-400 mt-2">
                {formatCurrency(cashFlow?.totalReceived)}
              </div>
              <div className="text-xs text-muted-foreground mt-2 flex flex-wrap gap-x-3 gap-y-1">
                <span>Mensalidades: {formatCurrency(cashFlow?.receivedMensalidades)}</span>
                <span>•</span>
                <span>Avulsos: {formatCurrency(cashFlow?.receivedAvulsos)}</span>
              </div>
            </CardContent>
          </Card>

          <Card className="border-amber-500/30 bg-amber-500/5">
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-sm font-medium text-amber-700 dark:text-amber-400">
                <span>Quanto Falta Entrar</span>
                <Clock className="h-5 w-5" />
              </div>
              <div className="text-3xl font-bold text-amber-700 dark:text-amber-400 mt-2">
                {formatCurrency(cashFlow?.totalPending)}
              </div>
              <div className="text-xs text-muted-foreground mt-2 flex flex-wrap gap-x-3 gap-y-1">
                <span>
                  {cashFlow?.pendingItems.length || 0} cliente(s)/item(ns) pendente(s)
                </span>
                {(cashFlow?.overdueCount || 0) > 0 && (
                  <span className="text-destructive font-semibold">
                    • {cashFlow?.overdueCount} atrasado(s)
                  </span>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-sm font-medium text-muted-foreground">
                <span>Total Previsto no Mês</span>
                <span className="font-bold text-foreground">{cashFlow?.progressPercent || 0}% recebido</span>
              </div>
              <div className="text-3xl font-bold mt-2">
                {formatCurrency(cashFlow?.totalExpected)}
              </div>
              <div className="w-full h-2.5 bg-muted rounded-full overflow-hidden mt-3">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${Math.min(cashFlow?.progressPercent || 0, 100)}%` }}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Busca */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar cliente ou descrição no caixa deste mês..."
          className="pl-9 h-11 bg-card"
        />
      </div>

      {/* Tabs */}
      <Tabs defaultValue="pendentes" className="w-full">
        <TabsList className="w-full sm:w-auto overflow-x-auto justify-start flex-nowrap h-auto p-1">
          <TabsTrigger value="pendentes" className="min-h-[38px]">
            Falta Pagar ({pendingItems.length})
          </TabsTrigger>
          <TabsTrigger value="pagos" className="min-h-[38px]">
            Já Pagaram ({paidItems.length})
          </TabsTrigger>
          <TabsTrigger value="todos" className="min-h-[38px]">
            Todos ({allItems.length})
          </TabsTrigger>
          <TabsTrigger value="configurar" className="min-h-[38px] gap-1.5">
            <Settings2 className="h-3.5 w-3.5" />
            Sem Mensalidade ({cashFlow?.clientsWithoutFee.length || 0})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pendentes" className="mt-4">
          <div className="border rounded-xl overflow-hidden divide-y bg-card">
            {pendingItems.length === 0 ? (
              <div className="p-12 text-center flex flex-col items-center">
                <CheckCircle2 className="h-12 w-12 text-emerald-500 mb-3 opacity-80" />
                <h3 className="text-lg font-medium">Nenhuma pendência para receber!</h3>
                <p className="text-sm text-muted-foreground mt-1 max-w-md">
                  {(cashFlow?.clientsWithoutFee.length || 0) > 0
                    ? 'Configure o valor da mensalidade dos clientes na aba "Sem Mensalidade" ou no cadastro do cliente.'
                    : 'Todos os valores lançados para este mês já foram confirmados como pagos.'}
                </p>
              </div>
            ) : (
              pendingItems.map(renderItemRow)
            )}
          </div>
        </TabsContent>

        <TabsContent value="pagos" className="mt-4">
          <div className="border rounded-xl overflow-hidden divide-y bg-card">
            {paidItems.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground">
                Nenhum pagamento confirmado em {monthLabel}.
              </div>
            ) : (
              paidItems.map(renderItemRow)
            )}
          </div>
        </TabsContent>

        <TabsContent value="todos" className="mt-4">
          <div className="border rounded-xl overflow-hidden divide-y bg-card">
            {allItems.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground">
                Nenhum lançamento financeiro encontrado em {monthLabel}.
              </div>
            ) : (
              allItems.map(renderItemRow)
            )}
          </div>
        </TabsContent>

        <TabsContent value="configurar" className="mt-4">
          <div className="border rounded-xl overflow-hidden divide-y bg-card">
            <div className="p-4 bg-muted/30">
              <h3 className="text-sm font-semibold">Clientes ativos ainda sem mensalidade recorrente</h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Informe o valor mensal e o dia de vencimento aqui para já entrar automaticamente todo mês no Fluxo de Caixa.
              </p>
            </div>
            {!cashFlow?.clientsWithoutFee.length ? (
              <div className="p-10 text-center text-sm text-muted-foreground">
                Todos os seus clientes ativos já possuem mensalidade configurada!
              </div>
            ) : (
              cashFlow.clientsWithoutFee.map((client) => (
                <QuickClientFeeRow key={client.id} client={client} />
              ))
            )}
          </div>
        </TabsContent>
      </Tabs>

      <CashFlowEntryModal
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
        referenceMonth={referenceMonth}
        editingItem={editingItem}
      />

      {cobrancaClient && (
        <WhatsAppCobrancaModal
          client={cobrancaClient}
          open={!!cobrancaClient}
          onOpenChange={(open) => !open && setCobrancaClient(null)}
        />
      )}

      <ConfirmModal
        open={!!deletingItem}
        onOpenChange={(open) => !open && setDeletingItem(null)}
        title="Remover lançamento do caixa"
        description={
          deletingItem?.source === 'quick_task'
            ? `Deseja zerar o valor financeiro de "${deletingItem.description}"? A tarefa continuará existindo normalmente na lista de tarefas.`
            : `Deseja excluir este lançamento de ${deletingItem?.clientName}?`
        }
        confirmText="Sim, remover"
        confirmVariant="destructive"
        onConfirm={() => {
          if (deletingItem) {
            deleteEntry.mutate(deletingItem, {
              onSettled: () => setDeletingItem(null),
            });
          }
        }}
        isPending={deleteEntry.isPending}
      />
    </div>
  );
}
