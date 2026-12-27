import { useState, useMemo, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useClients } from '@/hooks/use-clients';
import { useSaveCashFlowEntry, CashFlowItem } from '@/hooks/use-cash-flow';
import {
  DollarSign,
  Search,
  Check,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { format } from 'date-fns';
import { cn, parseCurrencyInput, buildDueDateForMonth } from '@/lib/utils';
import { toast } from 'sonner';
import type { MonthlyPaymentEntryType } from '@/lib/types';

interface CashFlowEntryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  referenceMonth: string; // 'YYYY-MM-01'
  editingItem?: CashFlowItem | null;
}

export function CashFlowEntryModal({
  open,
  onOpenChange,
  referenceMonth,
  editingItem,
}: CashFlowEntryModalProps) {
  const { data: clients, isLoading: clientsLoading } = useClients();
  const saveMutation = useSaveCashFlowEntry();

  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [clientSearch, setClientSearch] = useState('');
  const [entryType, setEntryType] = useState<MonthlyPaymentEntryType>('mensalidade');
  const [description, setDescription] = useState('Mensalidade Contábil');
  const [amountStr, setAmountStr] = useState('');
  const [dueDate, setDueDate] = useState(() => buildDueDateForMonth(referenceMonth, 10));
  const [isPaid, setIsPaid] = useState(false);
  const [notes, setNotes] = useState('');
  const [updateClientDefault, setUpdateClientDefault] = useState(true);

  useEffect(() => {
    if (!open) return;

    if (editingItem) {
      setSelectedClientId(editingItem.clientId || '');
      setEntryType(
        editingItem.source === 'virtual_client_fee' ? 'mensalidade' : editingItem.entryType
      );
      setDescription(editingItem.description);
      setAmountStr(editingItem.amount > 0 ? editingItem.amount.toFixed(2).replace('.', ',') : '');
      setDueDate(editingItem.dueDate);
      setIsPaid(editingItem.isPaid);
      setNotes(editingItem.notes || '');
      setUpdateClientDefault(editingItem.entryType === 'mensalidade');
    } else {
      setSelectedClientId('');
      setClientSearch('');
      setEntryType('mensalidade');
      setDescription('Mensalidade Contábil');
      setAmountStr('');
      setDueDate(buildDueDateForMonth(referenceMonth, 10));
      setIsPaid(false);
      setNotes('');
      setUpdateClientDefault(true);
    }
  }, [open, editingItem, referenceMonth]);

  const activeClients = useMemo(() => {
    return (clients || []).filter((c) => c.is_active);
  }, [clients]);

  const filteredClients = useMemo(() => {
    if (!clientSearch.trim()) return activeClients;
    const term = clientSearch.toLowerCase();
    return activeClients.filter(
      (c) =>
        c.name.toLowerCase().includes(term) ||
        (c.document && c.document.includes(term))
    );
  }, [activeClients, clientSearch]);

  const selectedClient = useMemo(() => {
    return (clients || []).find((c) => c.id === selectedClientId);
  }, [clients, selectedClientId]);

  const handleSelectClient = (clientId: string) => {
    setSelectedClientId(clientId);
    const client = activeClients.find((c) => c.id === clientId);
    if (client && entryType === 'mensalidade' && !editingItem) {
      setAmountStr(
        Number(client.monthly_fee) > 0
          ? Number(client.monthly_fee).toFixed(2).replace('.', ',')
          : ''
      );
      setDueDate(buildDueDateForMonth(referenceMonth, client.fee_due_day || 10));
    }
  };

  const handleTypeChange = (type: MonthlyPaymentEntryType) => {
    if (editingItem?.source === 'quick_task' || editingItem?.source === 'virtual_client_fee') {
      return;
    }
    setEntryType(type);
    if (!editingItem) {
      if (type === 'mensalidade') {
        setDescription('Mensalidade Contábil');
      } else if (type === 'avulso') {
        setDescription('Serviço Avulso');
      } else {
        setDescription('Outro Recebimento');
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedClientId) {
      toast.error('Selecione um cliente.');
      return;
    }

    const parsedAmount = parseCurrencyInput(amountStr);
    if (parsedAmount <= 0) {
      toast.error('Informe um valor maior que zero.');
      return;
    }

    if (!description.trim()) {
      toast.error('Informe a descrição do lançamento.');
      return;
    }

    saveMutation.mutate(
      {
        id: editingItem?.id,
        source: editingItem?.source,
        clientId: selectedClientId,
        referenceMonth,
        description: description.trim(),
        entryType,
        amount: parsedAmount,
        dueDate: dueDate || format(new Date(), 'yyyy-MM-dd'),
        isPaid,
        existingPaidAt: editingItem?.paidAt,
        notes: notes.trim() || undefined,
        updateClientDefault: entryType === 'mensalidade' ? updateClientDefault : false,
      },
      {
        onSuccess: () => {
          onOpenChange(false);
        },
      }
    );
  };

  const isEditing = !!editingItem;
  const isEditingTask = editingItem?.source === 'quick_task';
  const isEditingVirtualFee = editingItem?.source === 'virtual_client_fee';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[92vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
              <DollarSign className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold">
                {isEditing ? 'Editar Lançamento no Caixa' : 'Novo Lançamento no Caixa'}
              </DialogTitle>
              <DialogDescription className="text-xs sm:text-sm">
                Registre mensalidade ou recebimento avulso com data e valor.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          {/* Seleção do Cliente */}
          {!isEditing ? (
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <Label className="text-xs sm:text-sm font-semibold flex items-center gap-1.5">
                  <Building2 className="h-4 w-4 text-primary" />
                  1. Selecione o Cliente *
                </Label>
                {selectedClient && (
                  <span className="text-xs text-primary font-medium truncate max-w-[200px]">
                    {selectedClient.name}
                  </span>
                )}
              </div>

              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                  placeholder="Buscar cliente por nome ou CNPJ..."
                  className="pl-9 text-sm h-10"
                />
              </div>

              <div className="border rounded-lg divide-y max-h-40 overflow-y-auto bg-muted/20">
                {clientsLoading ? (
                  <div className="p-4 text-center text-xs text-muted-foreground">Carregando clientes...</div>
                ) : filteredClients.length === 0 ? (
                  <div className="p-4 text-center text-xs text-muted-foreground">Nenhum cliente encontrado.</div>
                ) : (
                  filteredClients.map((c) => {
                    const isSelected = c.id === selectedClientId;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleSelectClient(c.id)}
                        className={cn(
                          'w-full text-left p-3 min-h-[52px] flex items-center justify-between gap-3 transition-colors cursor-pointer',
                          isSelected
                            ? 'bg-primary/10 border-l-4 border-l-primary text-foreground font-medium'
                            : 'hover:bg-muted/60 text-muted-foreground hover:text-foreground'
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold truncate text-foreground">{c.name}</div>
                          <div className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5">
                            {c.document && <span>{c.document}</span>}
                            {Number(c.monthly_fee) > 0 && (
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 text-emerald-700 dark:text-emerald-400">
                                Mensalidade: R$ {Number(c.monthly_fee).toFixed(2).replace('.', ',')}
                              </Badge>
                            )}
                          </div>
                        </div>
                        <div
                          className={cn(
                            'h-6 w-6 rounded-full border flex items-center justify-center shrink-0 transition-colors',
                            isSelected
                              ? 'bg-primary border-primary text-primary-foreground'
                              : 'border-muted-foreground/30'
                          )}
                        >
                          {isSelected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            <div className="p-3 bg-muted/30 rounded-lg border flex items-center justify-between">
              <div>
                <span className="text-xs text-muted-foreground">Cliente</span>
                <p className="font-semibold text-sm">{selectedClient?.name || editingItem.clientName}</p>
              </div>
              <Badge variant="outline">
                {isEditingTask ? 'Tarefa Avulsa' : editingItem.entryType === 'mensalidade' ? 'Mensalidade' : 'Recebimento'}
              </Badge>
            </div>
          )}

          {/* Tipo do Lançamento */}
          {!isEditingTask && !isEditingVirtualFee && (
            <div className="space-y-1.5">
              <Label className="text-xs sm:text-sm font-semibold">Tipo de Receita</Label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { value: 'mensalidade', label: 'Mensalidade' },
                    { value: 'avulso', label: 'Serviço Avulso' },
                    { value: 'outro', label: 'Outro' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleTypeChange(opt.value)}
                    className={cn(
                      'px-3 py-2 rounded-lg border text-xs font-medium min-h-[44px] transition-all',
                      entryType === opt.value
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-muted/40 text-muted-foreground hover:bg-muted'
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Descrição */}
          <div className="space-y-1.5">
            <Label htmlFor="cf-desc" className="text-xs sm:text-sm font-semibold">
              Descrição *
            </Label>
            <Input
              id="cf-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex: Mensalidade Contábil ou Emissão de NF"
              className="h-10 text-sm"
              required
            />
          </div>

          {/* Valor e Data */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="cf-amount" className="text-xs sm:text-sm font-semibold">
                Valor (R$) *
              </Label>
              <Input
                id="cf-amount"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="Ex: 850,00"
                className="h-10 text-sm"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cf-due" className="text-xs sm:text-sm font-semibold flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-primary" />
                Data de Vencimento *
              </Label>
              <Input
                id="cf-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="h-10 text-sm"
                required
              />
            </div>
          </div>

          {/* Status de Pagamento */}
          <div className="space-y-1.5">
            <Label className="text-xs sm:text-sm font-semibold">Situação do Pagamento</Label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsPaid(false)}
                className={cn(
                  'flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border text-xs sm:text-sm font-medium min-h-[44px] transition-all',
                  !isPaid
                    ? 'bg-amber-500/15 border-amber-500 text-amber-800 dark:text-amber-300'
                    : 'bg-background border-border text-muted-foreground hover:bg-muted'
                )}
              >
                <Clock className="h-4 w-4" />
                Falta Pagar (Pendente)
              </button>
              <button
                type="button"
                onClick={() => setIsPaid(true)}
                className={cn(
                  'flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border text-xs sm:text-sm font-medium min-h-[44px] transition-all',
                  isPaid
                    ? 'bg-emerald-500/15 border-emerald-500 text-emerald-800 dark:text-emerald-300'
                    : 'bg-background border-border text-muted-foreground hover:bg-muted'
                )}
              >
                <CheckCircle2 className="h-4 w-4" />
                Já Pagou (Entrou no Caixa)
              </button>
            </div>
          </div>

          {entryType === 'mensalidade' && !isEditingTask && (
            <label className="flex items-center gap-2.5 p-3 border rounded-lg bg-muted/20 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={updateClientDefault}
                onChange={(e) => setUpdateClientDefault(e.target.checked)}
                className="h-4 w-4 accent-primary rounded cursor-pointer"
              />
              <span className="text-xs text-muted-foreground">
                Salvar este valor e dia como mensalidade recorrente padrão deste cliente (para os próximos meses)
              </span>
            </label>
          )}

          {/* Observações */}
          <div className="space-y-1.5">
            <Label htmlFor="cf-notes" className="text-xs text-muted-foreground">
              Observações (opcional)
            </Label>
            <Textarea
              id="cf-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Pago via PIX, ou acordo de parcelamento..."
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
              disabled={saveMutation.isPending || !selectedClientId}
              className="bg-emerald-600 hover:bg-emerald-700 text-white min-h-[44px] sm:min-h-0 gap-2"
            >
              <DollarSign className="h-4 w-4" />
              {saveMutation.isPending ? 'Salvando...' : 'Salvar Lançamento'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
