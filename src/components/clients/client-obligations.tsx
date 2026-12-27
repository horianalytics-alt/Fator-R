import { useState, useMemo } from 'react';
import { useObligationTypes, useAddClientObligation, useRemoveClientObligation } from '@/hooks/use-obligations';
import { Button } from '@/components/ui/button';
import { Trash2, Plus } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { ConfirmModal } from '@/components/shared/confirm-modal';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

interface ClientObligationsProps {
  clientId: string;
  obligations: any[];
}

export function ClientObligations({ clientId, obligations }: ClientObligationsProps) {
  const { data: obligationTypes, isLoading: isLoadingTypes } = useObligationTypes();
  const addMutation = useAddClientObligation();
  const removeMutation = useRemoveClientObligation();

  const [selectedTypeId, setSelectedTypeId] = useState<string>('');
  const [dueDay, setDueDay] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [obligationToRemove, setObligationToRemove] = useState<string | null>(null);

  const countByTypeId = useMemo(() => {
    const counts = new Map<string, number>();
    (obligations || []).forEach((o) => {
      counts.set(o.obligation_type_id, (counts.get(o.obligation_type_id) || 0) + 1);
    });
    return counts;
  }, [obligations]);

  const sortedObligations = useMemo(() => {
    return [...(obligations || [])].sort((a, b) => {
      if (a.due_day !== b.due_day) return a.due_day - b.due_day;
      const nameA = a.obligation_types?.name || '';
      const nameB = b.obligation_types?.name || '';
      return nameA.localeCompare(nameB);
    });
  }, [obligations]);

  const handleTypeChange = (typeId: string) => {
    setSelectedTypeId(typeId);
    const matched = obligationTypes?.find((t) => t.id === typeId);
    if (matched?.default_due_day && !dueDay) {
      setDueDay(String(matched.default_due_day));
    }
  };

  const handleAdd = () => {
    if (!selectedTypeId) return;
    const parsedDay = parseInt(dueDay, 10);
    if (isNaN(parsedDay) || parsedDay < 1 || parsedDay > 31) {
      toast.error('Informe um dia de vencimento válido entre 1 e 31.');
      return;
    }

    addMutation.mutate(
      {
        client_id: clientId,
        obligation_type_id: selectedTypeId,
        due_day: parsedDay,
        notes: notes.trim() || undefined,
      },
      {
        onSuccess: () => {
          setSelectedTypeId('');
          setDueDay('');
          setNotes('');
        },
      }
    );
  };

  const handleRemove = (id: string) => {
    setObligationToRemove(id);
  };

  const confirmRemove = () => {
    if (obligationToRemove) {
      removeMutation.mutate(obligationToRemove, {
        onSettled: () => setObligationToRemove(null),
      });
    }
  };

  // Mantém TODOS os tipos visíveis para permitir adicionar múltiplas datas (ex: várias NFs em dias diferentes)
  const availableTypes = obligationTypes || [];

  return (
    <div className="space-y-6">
      <div className="bg-muted/30 p-4 rounded-lg border space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-end">
          <div className="flex-1 w-full">
            <label className="text-sm font-medium mb-1 block">Obrigação</label>
            <Select value={selectedTypeId} onValueChange={handleTypeChange} disabled={isLoadingTypes}>
              <SelectTrigger className="min-h-[44px]">
                <SelectValue placeholder="Selecione uma obrigação" />
              </SelectTrigger>
              <SelectContent>
                {availableTypes.map((type) => {
                  const count = countByTypeId.get(type.id) || 0;
                  return (
                    <SelectItem key={type.id} value={type.id}>
                      {type.name} {count > 0 ? `(${count}x adicionada)` : ''}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          <div className="w-full md:w-28">
            <label className="text-sm font-medium mb-1 block">Dia do Venc.</label>
            <Input
              type="number"
              min="1"
              max="31"
              value={dueDay}
              onChange={(e) => setDueDay(e.target.value)}
              placeholder="Ex: 15"
              className="min-h-[44px]"
            />
          </div>

          <div className="w-full md:w-56">
            <label className="text-sm font-medium mb-1 block">Observação (opcional)</label>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: NF Serviços, Lote 2..."
              className="min-h-[44px]"
            />
          </div>

          <Button
            onClick={handleAdd}
            disabled={!selectedTypeId || !dueDay || addMutation.isPending}
            className="w-full md:w-auto min-h-[44px]"
          >
            <Plus className="h-4 w-4 mr-2" />
            Adicionar
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Dica: Você pode adicionar a mesma obrigação (como Nota Fiscal) várias vezes em dias diferentes do mês.
        </p>
      </div>

      <div className="border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="px-4 py-3 font-medium">Nome</th>
              <th className="px-4 py-3 font-medium">Dia do Vencimento</th>
              <th className="px-4 py-3 font-medium text-right">Ações</th>
            </tr>
          </thead>
          <tbody>
            {!sortedObligations.length ? (
              <tr>
                <td colSpan={3} className="px-4 py-8 text-center text-muted-foreground">
                  Nenhuma obrigação vinculada.
                </td>
              </tr>
            ) : (
              sortedObligations.map((obs) => (
                <tr key={obs.id} className="border-t">
                  <td className="px-4 py-3">
                    <div className="font-medium flex items-center gap-2 flex-wrap">
                      <span>{obs.obligation_types?.name}</span>
                      {obs.notes && (
                        <Badge variant="secondary" className="text-xs font-normal">
                          {obs.notes}
                        </Badge>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-medium">Dia {obs.due_day}</td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRemove(obs.id)}
                      disabled={removeMutation.isPending}
                      className="text-destructive hover:bg-destructive/10 min-w-[40px] min-h-[40px]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <ConfirmModal
        open={!!obligationToRemove}
        onOpenChange={(open) => !open && setObligationToRemove(null)}
        title="Confirmar ação"
        description="Deseja realmente remover esta obrigação? Essa ação não pode ser desfeita."
        confirmText="Sim, remover"
        onConfirm={confirmRemove}
        isPending={removeMutation.isPending}
      />
    </div>
  );
}
