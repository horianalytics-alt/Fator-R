import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@tanstack/react-router';
import { useMonthCashFlow, useToggleCashFlowPaid } from '@/hooks/use-cash-flow';
import { useMonthPersonalExpenses } from '@/hooks/use-personal-expenses';
import { formatCurrency, cn } from '@/lib/utils';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  Wallet,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Zap,
  Check,
  Receipt,
} from 'lucide-react';

export function CashFlowSummary() {
  const currentMonthDate = new Date();
  const referenceMonth = format(currentMonthDate, 'yyyy-MM-01');
  const monthLabel = format(currentMonthDate, "MMMM 'de' yyyy", { locale: ptBR });

  const { data: cashFlow, isLoading } = useMonthCashFlow(referenceMonth);
  const { data: expenses } = useMonthPersonalExpenses(referenceMonth);
  const togglePaid = useToggleCashFlowPaid();

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-64" />
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
          <Skeleton className="h-44 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (cashFlow?.needsMigration) {
    return (
      <Card className="border-amber-500/40 bg-amber-500/5">
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2 text-amber-700 dark:text-amber-400">
            <AlertTriangle className="h-5 w-5" />
            Fluxo de Caixa aguardando atualização do Banco de Dados
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Execute o script SQL de atualização no Supabase para ativar o Fluxo de Caixa, mensalidades dos clientes e cobranças avulsas.
        </CardContent>
      </Card>
    );
  }

  const totalReceived = cashFlow?.totalReceived || 0;
  const totalPending = cashFlow?.totalPending || 0;
  const totalExpected = cashFlow?.totalExpected || 0;
  const progressPercent = cashFlow?.progressPercent || 0;
  const pendingItems = cashFlow?.pendingItems || [];
  const paidItems = cashFlow?.paidItems || [];

  const netBalance = expenses ? totalReceived - expenses.totalExpenses : 0;
  const netBalancePaidOnly = expenses ? totalReceived - expenses.totalPaid : 0;
  const hasPaidOnlyDiff = expenses ? expenses.totalExpenses !== expenses.totalPaid : false;

  return (
    <Card className="overflow-hidden border-emerald-500/20">
      <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b bg-muted/20">
        <div className="space-y-0.5">
          <CardTitle className="text-lg font-bold flex items-center gap-2">
            <Wallet className="h-5 w-5 text-emerald-600" />
            <span>Fluxo de Caixa — {monthLabel}</span>
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Mensalidades recorrentes + tarefas avulsas cobradas no mês
          </p>
        </div>
        <Button asChild variant="outline" size="sm" className="gap-1.5 w-full sm:w-auto min-h-[40px]">
          <Link to="/financeiro">
            <span>Abrir Fluxo de Caixa</span>
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </Button>
      </CardHeader>

      <CardContent className="p-4 sm:p-6 space-y-6">
        {/* Totais */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl border bg-emerald-500/5 border-emerald-500/25">
            <div className="flex items-center justify-between text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <span>Quanto Entrou (Pago)</span>
              <CheckCircle2 className="h-4 w-4" />
            </div>
            <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1">
              {formatCurrency(totalReceived)}
            </div>
            <div className="text-[11px] text-muted-foreground mt-1">
              {paidItems.length} {paidItems.length === 1 ? 'recebimento' : 'recebimentos'} confirmado(s)
            </div>
          </div>

          <div className="p-4 rounded-xl border bg-amber-500/5 border-amber-500/25">
            <div className="flex items-center justify-between text-xs font-medium text-amber-700 dark:text-amber-400">
              <span>Quanto Falta Entrar</span>
              <Clock className="h-4 w-4" />
            </div>
            <div className="text-2xl font-bold text-amber-700 dark:text-amber-400 mt-1">
              {formatCurrency(totalPending)}
            </div>
            <div className="text-[11px] text-muted-foreground mt-1">
              {pendingItems.length} {pendingItems.length === 1 ? 'pendência' : 'pendências'}
              {cashFlow && cashFlow.overdueCount > 0 && (
                <span className="text-destructive font-semibold ml-1">
                  • {cashFlow.overdueCount} vencida(s)
                </span>
              )}
            </div>
          </div>

          <div className="p-4 rounded-xl border bg-card">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Total Previsto no Mês</span>
              <span className="font-bold text-foreground">{progressPercent}%</span>
            </div>
            <div className="text-2xl font-bold mt-1">
              {formatCurrency(totalExpected)}
            </div>
            <div className="w-full h-2 bg-muted rounded-full overflow-hidden mt-2.5">
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${Math.min(progressPercent, 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Abate Automático — Despesas Pessoais (Casa) */}
        {expenses && !expenses.needsMigration && (
          <div className="rounded-xl border border-dashed border-border bg-muted/25 p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Receipt className="h-3.5 w-3.5 text-rose-500 shrink-0" />
                <span>Abate Automático — Despesas Pessoais (Casa)</span>
              </div>
              <Link
                to={'/despesas' as never}
                className="text-xs font-medium text-primary hover:underline shrink-0"
              >
                Gerenciar Despesas →
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="p-3 rounded-lg border bg-background/80">
                <div className="text-[11px] font-medium text-muted-foreground">
                  (+) Entrou dos Clientes
                </div>
                <div className="text-base font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
                  {formatCurrency(totalReceived)}
                </div>
              </div>

              <div className="p-3 rounded-lg border bg-background/80">
                <div className="text-[11px] font-medium text-muted-foreground">
                  (-) Despesas da Casa
                </div>
                <div className="text-base font-bold text-rose-600 dark:text-rose-400 mt-0.5">
                  {formatCurrency(expenses.totalExpenses)}
                </div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  {expenses.pendingItems.length} pendente(s)
                </div>
              </div>

              <div
                className={cn(
                  'p-3 rounded-lg border',
                  netBalance >= 0
                    ? 'bg-emerald-500/5 border-emerald-500/30'
                    : 'bg-destructive/5 border-destructive/30'
                )}
              >
                <div className="text-[11px] font-medium text-muted-foreground">
                  (=) Sobra Líquida Final
                </div>
                <div
                  className={cn(
                    'text-base font-bold mt-0.5',
                    netBalance >= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-destructive'
                  )}
                >
                  {formatCurrency(netBalance)}
                </div>
                {hasPaidOnlyDiff && (
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    Considerando só pagas: {formatCurrency(netBalancePaidOnly)}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Listas: Quem Falta Pagar x Quem Pagou */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* QUEM FALTA PAGAR */}
          <div className="border rounded-xl overflow-hidden flex flex-col">
            <div className="px-4 py-3 bg-amber-500/10 border-b flex items-center justify-between">
              <h4 className="text-sm font-semibold flex items-center gap-2 text-amber-800 dark:text-amber-300">
                <Clock className="h-4 w-4" />
                Quem Falta Pagar ({pendingItems.length})
              </h4>
              <span className="text-xs font-bold text-amber-800 dark:text-amber-300">
                {formatCurrency(totalPending)}
              </span>
            </div>

            {pendingItems.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted-foreground flex-1 flex flex-col items-center justify-center">
                <CheckCircle2 className="h-7 w-7 text-emerald-500 mb-1.5 opacity-80" />
                {totalExpected > 0
                  ? 'Todos os clientes deste mês já pagaram!'
                  : 'Nenhuma mensalidade ou cobrança prevista neste mês.'}
              </div>
            ) : (
              <div className="divide-y max-h-72 overflow-y-auto">
                {pendingItems.map((item) => (
                  <div
                    key={item.id}
                    className={cn(
                      'p-3 flex items-center justify-between gap-2 text-xs',
                      item.isOverdue && 'bg-destructive/5'
                    )}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {item.clientId ? (
                          <Link
                            to="/clientes/$clientId"
                            params={{ clientId: item.clientId }}
                            className="font-semibold text-sm hover:underline truncate max-w-[170px]"
                            title={item.clientName}
                          >
                            {item.clientName}
                          </Link>
                        ) : (
                          <span className="font-semibold text-sm truncate max-w-[170px]" title={item.clientName}>
                            {item.clientName}
                          </span>
                        )}
                        {item.entryType === 'avulso' && (
                          <Badge variant="outline" className="text-[10px] px-1 py-0 h-4 bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-300">
                            <Zap className="h-2.5 w-2.5 mr-0.5 fill-current" />
                            Avulsa
                          </Badge>
                        )}
                        {item.isOverdue && (
                          <Badge variant="destructive" className="text-[10px] px-1 py-0 h-4">
                            Vencido
                          </Badge>
                        )}
                      </div>
                      <div className="text-[11px] text-muted-foreground truncate">
                        {item.description} • Venc. {format(parseISO(item.dueDate), 'dd/MM')}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-bold text-sm text-foreground">
                        {formatCurrency(item.amount)}
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => togglePaid.mutate(item)}
                        disabled={togglePaid.isPending}
                        className="h-9 px-2.5 text-xs border-emerald-500/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-600 hover:text-white gap-1"
                        title="Confirmar recebimento com 1 clique"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Recebi
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* QUEM JÁ PAGOU */}
          <div className="border rounded-xl overflow-hidden flex flex-col">
            <div className="px-4 py-3 bg-emerald-500/10 border-b flex items-center justify-between">
              <h4 className="text-sm font-semibold flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                Quem Já Pagou ({paidItems.length})
              </h4>
              <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                {formatCurrency(totalReceived)}
              </span>
            </div>

            {paidItems.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted-foreground flex-1 flex flex-col items-center justify-center">
                Nenhum pagamento confirmado neste mês ainda.
              </div>
            ) : (
              <div className="divide-y max-h-72 overflow-y-auto">
                {paidItems.map((item) => (
                  <div key={item.id} className="p-3 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {item.clientId ? (
                          <Link
                            to="/clientes/$clientId"
                            params={{ clientId: item.clientId }}
                            className="font-semibold text-sm hover:underline truncate max-w-[190px]"
                            title={item.clientName}
                          >
                            {item.clientName}
                          </Link>
                        ) : (
                          <span className="font-semibold text-sm truncate max-w-[190px]" title={item.clientName}>
                            {item.clientName}
                          </span>
                        )}
                        {item.entryType === 'avulso' && (
                          <Badge variant="outline" className="text-[10px] px-1 py-0 h-4 bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-300">
                            Avulsa
                          </Badge>
                        )}
                      </div>
                      <div className="text-[11px] text-muted-foreground truncate">
                        {item.description} •{' '}
                        {item.paidAt
                          ? `Pago em ${format(new Date(item.paidAt), 'dd/MM')}`
                          : `Venc. ${format(parseISO(item.dueDate), 'dd/MM')}`}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-bold text-sm text-emerald-700 dark:text-emerald-400">
                        {formatCurrency(item.amount)}
                      </span>
                      <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20 text-[10px]">
                        Pago
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
