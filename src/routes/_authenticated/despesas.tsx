import { useState, useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { format, addMonths, subMonths, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  useMonthPersonalExpenses,
  useTogglePersonalExpensePaid,
  useDeletePersonalExpense,
  PersonalExpenseItem,
} from "@/hooks/use-personal-expenses";
import { useMonthCashFlow } from "@/hooks/use-cash-flow";
import { PersonalExpenseModal } from "@/components/expenses/personal-expense-modal";
import { ConfirmModal } from "@/components/shared/confirm-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatCurrency } from "@/lib/utils";
import {
  Home,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  CheckCircle2,
  Check,
  Undo2,
  Pencil,
  Trash2,
  AlertTriangle,
  Repeat,
  CalendarDays,
  ArrowDownCircle,
  ArrowUpCircle,
  Scale,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/despesas")({
  component: DespesasRoute,
});

function DespesasRoute() {
  const [currentMonth, setCurrentMonth] = useState<Date>(() => new Date());
  const referenceMonth = format(currentMonth, "yyyy-MM-01");
  const rawMonthLabel = format(currentMonth, "MMMM 'de' yyyy", { locale: ptBR });
  const monthLabel = rawMonthLabel.charAt(0).toUpperCase() + rawMonthLabel.slice(1);

  const { data: expenses, isLoading: expensesLoading } = useMonthPersonalExpenses(referenceMonth);
  const { data: cashFlow, isLoading: cashFlowLoading } = useMonthCashFlow(referenceMonth);
  const togglePaid = useTogglePersonalExpensePaid();
  const deleteMutation = useDeletePersonalExpense();

  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PersonalExpenseItem | null>(null);
  const [deletingItem, setDeletingItem] = useState<PersonalExpenseItem | null>(null);

  const filterBySearch = (items: PersonalExpenseItem[]) => {
    if (!search.trim()) return items;
    const term = search.toLowerCase();
    return items.filter(
      (i) =>
        i.description.toLowerCase().includes(term) ||
        (i.notes && i.notes.toLowerCase().includes(term)),
    );
  };

  const pendingItems = useMemo(
    () => filterBySearch(expenses?.pendingItems || []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [expenses?.pendingItems, search],
  );
  const paidItems = useMemo(
    () => filterBySearch(expenses?.paidItems || []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [expenses?.paidItems, search],
  );
  const allItems = useMemo(
    () => filterBySearch(expenses?.allItems || []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [expenses?.allItems, search],
  );

  const totalReceived = cashFlow?.totalReceived || 0;
  const totalExpenses = expenses?.totalExpenses || 0;
  const totalPaid = expenses?.totalPaid || 0;
  const totalPending = expenses?.totalPending || 0;
  const netProfit = totalReceived - totalExpenses;
  const inPocketToday = totalReceived - totalPaid;
  const isPositiveNet = netProfit >= 0;

  const handleOpenNew = () => {
    setEditingItem(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: PersonalExpenseItem) => {
    setEditingItem(item);
    setIsModalOpen(true);
  };

  const renderItemRow = (item: PersonalExpenseItem) => {
    return (
      <div
        key={item.id}
        className={cn(
          "p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors",
          item.isPaid ? "bg-muted/20" : item.isOverdue ? "bg-destructive/5" : "bg-card",
        )}
      >
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-base truncate max-w-[300px]" title={item.description}>
              {item.description}
            </span>

            {item.isFixed ? (
              <Badge
                variant="outline"
                className="text-[11px] bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/30 gap-1"
              >
                <Repeat className="h-3 w-3" />
                Fixa (todo mês)
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="text-[11px] bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/30 gap-1"
              >
                <CalendarDays className="h-3 w-3" />
                Só este mês
              </Badge>
            )}

            {item.isPaid ? (
              <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-[11px]">
                Paga
              </Badge>
            ) : item.isOverdue ? (
              <Badge variant="destructive" className="text-[11px]">
                Vencida
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30 text-[11px]"
              >
                A Pagar
              </Badge>
            )}
          </div>

          <div className="text-xs sm:text-sm text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1">
            <span
              className={cn(item.isOverdue && !item.isPaid && "text-destructive font-semibold")}
            >
              Venc.: {format(parseISO(item.dueDate), "dd/MM/yyyy")}
            </span>
            {item.isPaid && item.paidAt && (
              <>
                <span>•</span>
                <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                  Paga em {format(new Date(item.paidAt), "dd/MM/yyyy")}
                </span>
              </>
            )}
          </div>
          {item.notes && <p className="text-xs text-muted-foreground italic">Obs: {item.notes}</p>}
        </div>

        <div className="flex flex-wrap items-center justify-between md:justify-end gap-3 shrink-0">
          <div className="text-left md:text-right mr-1">
            <div
              className={cn(
                "text-lg font-bold",
                item.isPaid ? "text-emerald-700 dark:text-emerald-400" : "text-foreground",
              )}
            >
              {formatCurrency(item.amount)}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {!item.isPaid ? (
              <Button
                onClick={() => togglePaid.mutate(item)}
                disabled={togglePaid.isPending}
                className="bg-emerald-600 hover:bg-emerald-700 text-white min-h-[44px] px-4 gap-1.5 font-medium shadow-xs"
              >
                <Check className="h-4 w-4" />
                <span>Marcar Paga</span>
              </Button>
            ) : (
              <Button
                variant="outline"
                onClick={() => togglePaid.mutate(item)}
                disabled={togglePaid.isPending}
                className="min-h-[44px] px-3 gap-1.5 text-xs"
                title="Marcar novamente como não paga"
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span>Desfazer</span>
              </Button>
            )}

            <Button
              variant="ghost"
              size="icon"
              onClick={() => handleOpenEdit(item)}
              className="min-h-[44px] min-w-[44px]"
              title="Editar despesa"
            >
              <Pencil className="h-4 w-4 text-muted-foreground" />
            </Button>

            <Button
              variant="ghost"
              size="icon"
              onClick={() => setDeletingItem(item)}
              className="min-h-[44px] min-w-[44px] text-destructive hover:text-destructive hover:bg-destructive/10"
              title="Excluir despesa"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    );
  };

  const isLoading = expensesLoading || cashFlowLoading;

  return (
    <div className="space-y-6">
      {/* Cabeçalho + Seletor de Mês */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Home className="h-6 w-6 text-rose-600 dark:text-rose-400" />
            Despesas Pessoais (Casa)
          </h1>
          <p className="text-muted-foreground mt-1">
            Suas contas pessoais e da casa — totalmente separadas da contabilidade, com abate
            automático no seu lucro.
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
            <span className="px-3 text-sm font-semibold min-w-[155px] text-center">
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
            className="bg-rose-600 hover:bg-rose-700 text-white min-h-[44px] px-4 gap-2 font-medium"
          >
            <Plus className="h-4 w-4" />
            Nova Despesa
          </Button>
        </div>
      </div>

      {/* Aviso de migração pendente */}
      {expenses?.needsMigration && (
        <Card className="border-amber-500/50 bg-amber-500/10">
          <CardContent className="p-4 flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-semibold text-amber-800 dark:text-amber-300">
                Atualização pendente no Banco de Dados (Supabase)
              </p>
              <p className="text-muted-foreground mt-1">
                Rode o script SQL das Despesas Pessoais no Supabase SQL Editor para criar as tabelas
                de contas da casa e despesas recorrentes.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Bloco de Cálculo Automático */}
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
                <span>(+) Entrou dos Clientes</span>
                <ArrowUpCircle className="h-5 w-5" />
              </div>
              <div className="text-3xl font-bold text-emerald-700 dark:text-emerald-400 mt-2">
                {formatCurrency(totalReceived)}
              </div>
              <p className="text-xs text-muted-foreground mt-2">Recebido dos clientes no mês</p>
            </CardContent>
          </Card>

          <Card className="border-rose-500/30 bg-rose-500/5">
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-sm font-medium text-rose-700 dark:text-rose-400">
                <span>(-) Despesas da Casa</span>
                <ArrowDownCircle className="h-5 w-5" />
              </div>
              <div className="text-3xl font-bold text-rose-700 dark:text-rose-400 mt-2">
                {formatCurrency(totalExpenses)}
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                Pago: {formatCurrency(totalPaid)} • Falta: {formatCurrency(totalPending)}
              </p>
            </CardContent>
          </Card>

          <Card
            className={cn(
              isPositiveNet
                ? "border-emerald-500/40 bg-emerald-500/10"
                : "border-destructive/40 bg-destructive/10",
            )}
          >
            <CardContent className="p-5">
              <div
                className={cn(
                  "flex items-center justify-between text-sm font-medium",
                  isPositiveNet ? "text-emerald-700 dark:text-emerald-400" : "text-destructive",
                )}
              >
                <span>(=) Sobra Líquida Final</span>
                <Scale className="h-5 w-5" />
              </div>
              <div
                className={cn(
                  "text-3xl font-bold mt-2",
                  isPositiveNet ? "text-emerald-700 dark:text-emerald-400" : "text-destructive",
                )}
              >
                {formatCurrency(netProfit)}
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                No bolso hoje (descontando só pagas): {formatCurrency(inPocketToday)}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Campo de busca por descrição */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar despesa por descrição..."
          className="pl-9 h-11 bg-card"
        />
      </div>

      {/* Abas */}
      <Tabs defaultValue="pendentes" className="w-full">
        <TabsList className="w-full sm:w-auto overflow-x-auto justify-start flex-nowrap h-auto p-1">
          <TabsTrigger value="pendentes" className="min-h-[38px]">
            Falta Pagar ({pendingItems.length})
          </TabsTrigger>
          <TabsTrigger value="pagas" className="min-h-[38px]">
            Já Paguei ({paidItems.length})
          </TabsTrigger>
          <TabsTrigger value="todas" className="min-h-[38px]">
            Todas ({allItems.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pendentes" className="mt-4">
          <div className="border rounded-xl overflow-hidden divide-y bg-card">
            {pendingItems.length === 0 ? (
              <div className="p-12 text-center flex flex-col items-center">
                <CheckCircle2 className="h-12 w-12 text-emerald-500 mb-3 opacity-80" />
                <h3 className="text-lg font-medium">Nenhuma conta pendente neste mês!</h3>
                <p className="text-sm text-muted-foreground mt-1 max-w-md">
                  Todas as despesas da casa lançadas em {monthLabel} já estão pagas ou nenhuma foi
                  cadastrada ainda.
                </p>
              </div>
            ) : (
              pendingItems.map(renderItemRow)
            )}
          </div>
        </TabsContent>

        <TabsContent value="pagas" className="mt-4">
          <div className="border rounded-xl overflow-hidden divide-y bg-card">
            {paidItems.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground">
                Nenhuma despesa marcada como paga em {monthLabel}.
              </div>
            ) : (
              paidItems.map(renderItemRow)
            )}
          </div>
        </TabsContent>

        <TabsContent value="todas" className="mt-4">
          <div className="border rounded-xl overflow-hidden divide-y bg-card">
            {allItems.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground">
                Nenhuma despesa pessoal encontrada em {monthLabel}.
              </div>
            ) : (
              allItems.map(renderItemRow)
            )}
          </div>
        </TabsContent>
      </Tabs>

      <PersonalExpenseModal
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
        referenceMonth={referenceMonth}
        editingItem={editingItem}
      />

      <ConfirmModal
        open={!!deletingItem}
        onOpenChange={(open) => !open && setDeletingItem(null)}
        title="Excluir despesa pessoal"
        description={
          deletingItem?.templateId
            ? `Deseja excluir "${deletingItem.description}"? Como esta é uma despesa fixa recorrente, ela também deixará de aparecer automaticamente nos próximos meses.`
            : `Deseja excluir a despesa "${deletingItem?.description}" deste mês?`
        }
        confirmText="Sim, excluir"
        confirmVariant="destructive"
        onConfirm={() => {
          if (deletingItem) {
            deleteMutation.mutate(
              {
                item: deletingItem,
                deleteRecurringTemplate: !!deletingItem.templateId,
              },
              {
                onSettled: () => setDeletingItem(null),
              },
            );
          }
        }}
        isPending={deleteMutation.isPending}
      />
    </div>
  );
}
