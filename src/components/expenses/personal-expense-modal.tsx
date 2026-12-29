import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useSavePersonalExpense, PersonalExpenseItem } from "@/hooks/use-personal-expenses";
import { Home, Repeat, CalendarDays, Calendar, CheckCircle2, Clock } from "lucide-react";
import { cn, parseCurrencyInput, buildDueDateForMonth } from "@/lib/utils";
import { toast } from "sonner";

const QUICK_DESCRIPTIONS = [
  "Conta de Luz",
  "Conta de Água",
  "Internet / Celular",
  "Aluguel / Condomínio",
  "Supermercado",
  "Cartão de Crédito",
] as const;

export interface PersonalExpenseModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  referenceMonth: string;
  editingItem?: PersonalExpenseItem | null;
}

export function PersonalExpenseModal({
  open,
  onOpenChange,
  referenceMonth,
  editingItem,
}: PersonalExpenseModalProps) {
  const saveMutation = useSavePersonalExpense();

  const [description, setDescription] = useState("");
  const [isFixed, setIsFixed] = useState(false);
  const [amountStr, setAmountStr] = useState("");
  const [dueDate, setDueDate] = useState(() => buildDueDateForMonth(referenceMonth, 10));
  const [isPaid, setIsPaid] = useState(false);
  const [updateTemplateDefault, setUpdateTemplateDefault] = useState(false);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!open) return;

    if (editingItem) {
      setDescription(editingItem.description);
      setIsFixed(editingItem.isFixed);
      setAmountStr(editingItem.amount > 0 ? editingItem.amount.toFixed(2).replace(".", ",") : "");
      setDueDate(editingItem.dueDate);
      setIsPaid(editingItem.isPaid);
      setUpdateTemplateDefault(false);
      setNotes(editingItem.notes || "");
    } else {
      setDescription("");
      setIsFixed(false);
      setAmountStr("");
      setDueDate(buildDueDateForMonth(referenceMonth, 10));
      setIsPaid(false);
      setUpdateTemplateDefault(false);
      setNotes("");
    }
  }, [open, editingItem, referenceMonth]);

  const isEditing = !!editingItem;
  const isEditingVirtualTemplate = editingItem?.source === "virtual_template";
  const showTemplateDefaultCheckbox = isEditing && isFixed && !!editingItem?.templateId;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedDescription = description.trim();
    if (!trimmedDescription) {
      toast.error("Informe a descrição da despesa.");
      return;
    }

    const parsedAmount = parseCurrencyInput(amountStr);
    if (parsedAmount <= 0) {
      toast.error("Informe um valor maior que zero.");
      return;
    }

    const effectiveDueDate = dueDate || buildDueDateForMonth(referenceMonth, 10);

    saveMutation.mutate(
      {
        id: editingItem?.id,
        source: editingItem?.source,
        templateId: editingItem?.templateId,
        description: trimmedDescription,
        amount: parsedAmount,
        dueDate: effectiveDueDate,
        referenceMonth,
        isFixed,
        isPaid,
        existingPaidAt: editingItem?.paidAt,
        notes: notes.trim() || undefined,
        updateTemplateDefault: showTemplateDefaultCheckbox ? updateTemplateDefault : false,
      },
      {
        onSuccess: () => {
          onOpenChange(false);
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px] max-h-[92vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <Home className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold">
                {isEditing ? "Editar Despesa Pessoal" : "Nova Despesa Pessoal (Casa)"}
              </DialogTitle>
              <DialogDescription className="text-xs sm:text-sm">
                Registre suas contas pessoais ou da casa com valor e vencimento.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          {/* Descrição da Despesa + Chips opcionais */}
          <div className="space-y-2">
            <Label htmlFor="pe-desc" className="text-xs sm:text-sm font-semibold">
              Descrição da Despesa *
            </Label>
            <Input
              id="pe-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex: Conta de Luz, Água, Mercado, Gás..."
              className="h-10 text-sm"
              required
            />
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {QUICK_DESCRIPTIONS.map((chip) => {
                const active = description.trim().toLowerCase() === chip.toLowerCase();
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setDescription(chip)}
                    className={cn(
                      "px-2.5 py-1 rounded-full border text-xs transition-colors cursor-pointer",
                      active
                        ? "bg-primary/15 border-primary text-primary font-medium"
                        : "bg-muted/40 border-border text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Frequência */}
          <div className="space-y-1.5">
            <Label className="text-xs sm:text-sm font-semibold">Frequência</Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsFixed(true)}
                className={cn(
                  "flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border text-xs sm:text-sm font-medium min-h-[44px] transition-all cursor-pointer",
                  isFixed
                    ? "bg-blue-500/15 border-blue-500 text-blue-800 dark:text-blue-300"
                    : "bg-background border-border text-muted-foreground hover:bg-muted",
                )}
              >
                <Repeat className="h-4 w-4 shrink-0" />
                <span>Repete todo mês (Fixa)</span>
              </button>
              <button
                type="button"
                disabled={isEditingVirtualTemplate}
                onClick={() => setIsFixed(false)}
                title={
                  isEditingVirtualTemplate
                    ? "Para remover a recorrência de uma despesa fixa, use Excluir na lista."
                    : undefined
                }
                className={cn(
                  "flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border text-xs sm:text-sm font-medium min-h-[44px] transition-all",
                  isEditingVirtualTemplate
                    ? "opacity-50 cursor-not-allowed bg-muted/40 border-border text-muted-foreground"
                    : "cursor-pointer",
                  !isFixed && !isEditingVirtualTemplate
                    ? "bg-purple-500/15 border-purple-500 text-purple-800 dark:text-purple-300"
                    : !isEditingVirtualTemplate &&
                        "bg-background border-border text-muted-foreground hover:bg-muted",
                )}
              >
                <CalendarDays className="h-4 w-4 shrink-0" />
                <span>Só este mês (Variável)</span>
              </button>
            </div>
          </div>

          {/* Valor e Data de Vencimento */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="pe-amount" className="text-xs sm:text-sm font-semibold">
                Valor (R$) *
              </Label>
              <Input
                id="pe-amount"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="Ex: 245,90"
                className="h-10 text-sm"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="pe-due"
                className="text-xs sm:text-sm font-semibold flex items-center gap-1"
              >
                <Calendar className="h-3.5 w-3.5 text-primary" />
                Data de Vencimento *
              </Label>
              <Input
                id="pe-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="h-10 text-sm"
                required
              />
            </div>
          </div>

          {/* Situação do Pagamento */}
          <div className="space-y-1.5">
            <Label className="text-xs sm:text-sm font-semibold">Situação do Pagamento</Label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsPaid(false)}
                className={cn(
                  "flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border text-xs sm:text-sm font-medium min-h-[44px] transition-all cursor-pointer",
                  !isPaid
                    ? "bg-amber-500/15 border-amber-500 text-amber-800 dark:text-amber-300"
                    : "bg-background border-border text-muted-foreground hover:bg-muted",
                )}
              >
                <Clock className="h-4 w-4 shrink-0" />
                <span>Falta Pagar</span>
              </button>
              <button
                type="button"
                onClick={() => setIsPaid(true)}
                className={cn(
                  "flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border text-xs sm:text-sm font-medium min-h-[44px] transition-all cursor-pointer",
                  isPaid
                    ? "bg-emerald-500/15 border-emerald-500 text-emerald-800 dark:text-emerald-300"
                    : "bg-background border-border text-muted-foreground hover:bg-muted",
                )}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Já Paguei</span>
              </button>
            </div>
          </div>

          {/* Checkbox opcional ao editar despesa fixa */}
          {showTemplateDefaultCheckbox && (
            <label className="flex items-center gap-2.5 p-3 border rounded-lg bg-muted/20 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={updateTemplateDefault}
                onChange={(e) => setUpdateTemplateDefault(e.target.checked)}
                className="h-4 w-4 accent-primary rounded cursor-pointer"
              />
              <span className="text-xs text-muted-foreground">
                Atualizar valor e dia padrão para os próximos meses
              </span>
            </label>
          )}

          {/* Observações */}
          <div className="space-y-1.5">
            <Label htmlFor="pe-notes" className="text-xs text-muted-foreground">
              Observações (opcional)
            </Label>
            <Textarea
              id="pe-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Débito automático, pago via PIX, parcela 2/5..."
              className="text-xs min-h-[56px] resize-none"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-3 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="min-h-[44px] sm:min-h-0"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={saveMutation.isPending}
              className="bg-rose-600 hover:bg-rose-700 text-white min-h-[44px] sm:min-h-0 gap-2"
            >
              <Home className="h-4 w-4" />
              {saveMutation.isPending ? "Salvando..." : "Salvar Despesa"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
