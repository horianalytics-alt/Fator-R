import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/hooks/use-auth";
import { 
  useObligationTypes, 
  useAddObligationType, 
  useUpdateObligationType, 
  useDeleteObligationType 
} from "@/hooks/use-obligations";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LogOut, Plus, Pencil, Trash2, Eye, EyeOff, KeyRound, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ConfirmModal } from "@/components/shared/confirm-modal";
import { PixSettingsCard } from "@/components/config/pix-settings-card";
import type { ObligationType } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/configuracoes")({
  component: ConfiguracoesRoute,
});

function ConfiguracoesRoute() {
  const { session, signOut, updatePassword } = useAuth();
  const navigate = useNavigate();
  const { data: obligationTypes, isLoading } = useObligationTypes();
  const addObligationType = useAddObligationType();
  const updateObligationType = useUpdateObligationType();
  const deleteObligationType = useDeleteObligationType();

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingType, setEditingType] = useState<ObligationType | null>(null);

  const [formState, setFormState] = useState({
    name: "",
    description: "",
    default_due_day: "",
  });

  const handleSignOut = async () => {
    await signOut();
    navigate({ to: "/login" });
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword.length < 6) {
      toast.error("A nova senha deve ter pelo menos 6 caracteres.");
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error("As senhas não coincidem.");
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const { error } = await updatePassword(newPassword);
      if (error) {
        throw error;
      }
      toast.success("Senha atualizada com sucesso!");
      setNewPassword("");
      setConfirmPassword("");
      setShowNewPassword(false);
      setShowConfirmPassword(false);
    } catch (error: unknown) {
      console.error(error);
      const message = error instanceof Error ? error.message : "Erro ao atualizar senha.";
      toast.error(message);
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleOpenAdd = () => {
    setFormState({ name: "", description: "", default_due_day: "" });
    setIsAddOpen(true);
  };

  const handleOpenEdit = (type: ObligationType) => {
    setEditingType(type);
    setFormState({
      name: type.name,
      description: type.description || "",
      default_due_day: type.default_due_day ? String(type.default_due_day) : "",
    });
  };

  const handleCreateType = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.name) return;

    addObligationType.mutate({
      name: formState.name,
      description: formState.description || undefined,
      default_due_day: formState.default_due_day ? parseInt(formState.default_due_day) : undefined,
    }, {
      onSuccess: () => {
        setIsAddOpen(false);
        setFormState({ name: "", description: "", default_due_day: "" });
      }
    });
  };

  const handleUpdateType = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingType || !formState.name) return;

    updateObligationType.mutate({
      id: editingType.id,
      name: formState.name,
      description: formState.description || null,
      default_due_day: formState.default_due_day ? parseInt(formState.default_due_day) : null,
    }, {
      onSuccess: () => {
        setEditingType(null);
        setFormState({ name: "", description: "", default_due_day: "" });
      }
    });
  };

  const [deleteData, setDeleteData] = useState<{id: string, name: string} | null>(null);

  const handleDeleteType = (id: string, name: string) => {
    setDeleteData({ id, name });
  };

  const confirmDelete = () => {
    if (deleteData) {
      deleteObligationType.mutate(deleteData.id, {
        onSettled: () => setDeleteData(null)
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Configurações</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Sua Conta</CardTitle>
          <CardDescription>Gerencie suas informações de acesso.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <div>
              <Label className="text-muted-foreground">E-mail de acesso</Label>
              <div className="font-medium mt-1">{session?.user?.email || "Usuário não logado"}</div>
            </div>
            <div className="space-y-1">
              <Badge
                variant="outline"
                className="border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300 font-medium gap-1.5 py-1"
              >
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                Acesso Restrito Ativo (Somente equipe autorizada)
              </Badge>
              <p className="text-xs text-muted-foreground">
                Novos cadastros públicos são bloqueados. Apenas e-mails autorizados do escritório
                podem acessar o sistema.
              </p>
            </div>
          </div>
          <Button variant="destructive" onClick={handleSignOut}>
            <LogOut className="mr-2 h-4 w-4" />
            Sair da Conta
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <CardTitle>Segurança e Senha</CardTitle>
              <CardDescription>Defina ou altere sua senha de acesso.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpdatePassword} className="space-y-4 max-w-md">
            <div className="space-y-2">
              <Label htmlFor="settings-new-password">Nova senha</Label>
              <div className="relative">
                <Input
                  id="settings-new-password"
                  type={showNewPassword ? "text" : "password"}
                  placeholder="Mínimo de 6 caracteres"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={6}
                  required
                  className="pr-10 text-base sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                  aria-label={showNewPassword ? "Ocultar nova senha" : "Mostrar nova senha"}
                >
                  {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="settings-confirm-password">Confirmar nova senha</Label>
              <div className="relative">
                <Input
                  id="settings-confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Repita a nova senha"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  minLength={6}
                  required
                  className="pr-10 text-base sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                  aria-label={
                    showConfirmPassword
                      ? "Ocultar confirmação de senha"
                      : "Mostrar confirmação de senha"
                  }
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
            <Button type="submit" className="min-h-[44px]" disabled={isUpdatingPassword}>
              {isUpdatingPassword ? "Atualizando..." : "Atualizar Senha"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <PixSettingsCard />

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <div className="space-y-1">
            <CardTitle>Tipos de Obrigações</CardTitle>
            <CardDescription>Obrigações padrão disponíveis no sistema.</CardDescription>
          </div>
          <Button size="sm" onClick={handleOpenAdd}>
            <Plus className="mr-2 h-4 w-4" />
            Novo Tipo
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-sm text-muted-foreground mt-4">Carregando tipos...</div>
          ) : obligationTypes?.length === 0 ? (
            <div className="text-sm text-muted-foreground mt-4">Nenhum tipo de obrigação configurado.</div>
          ) : (
            <div className="mt-4 border rounded-md divide-y">
              {obligationTypes?.map((type) => (
                <div key={type.id} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex-1">
                    <div className="font-medium">{type.name}</div>
                    {type.description && (
                      <div className="text-sm text-muted-foreground">{type.description}</div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {type.default_due_day && (
                      <div className="text-sm px-2.5 py-1 bg-muted rounded-md whitespace-nowrap font-medium">
                        Vence dia {type.default_due_day}
                      </div>
                    )}
                    <Button 
                      variant="ghost" 
                      size="icon"
                      onClick={() => handleOpenEdit(type)}
                      title="Editar obrigação"
                    >
                      <Pencil className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="icon"
                      onClick={() => handleDeleteType(type.id, type.name)}
                      title="Excluir obrigação"
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal Criar */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Criar Tipo de Obrigação</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateType} className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nome da Obrigação *</Label>
              <Input 
                id="name" 
                placeholder="Ex: DAS, PIS/COFINS, etc." 
                value={formState.name}
                onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Descrição</Label>
              <Input 
                id="description" 
                placeholder="Breve descrição (opcional)" 
                value={formState.description}
                onChange={(e) => setFormState({ ...formState, description: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="default_due_day">Dia do Vencimento Padrão (1-31)</Label>
              <Input 
                id="default_due_day" 
                type="number"
                min="1"
                max="31"
                placeholder="Ex: 20" 
                value={formState.default_due_day}
                onChange={(e) => setFormState({ ...formState, default_due_day: e.target.value })}
              />
            </div>
            <div className="flex justify-end space-x-2 pt-4">
              <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={addObligationType.isPending || !formState.name}>
                {addObligationType.isPending ? "Criando..." : "Criar"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Editar */}
      <Dialog open={!!editingType} onOpenChange={(open) => !open && setEditingType(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Tipo de Obrigação</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdateType} className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label htmlFor="edit-name">Nome da Obrigação *</Label>
              <Input 
                id="edit-name" 
                placeholder="Ex: DAS, PIS/COFINS, etc." 
                value={formState.name}
                onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-description">Descrição</Label>
              <Input 
                id="edit-description" 
                placeholder="Breve descrição (opcional)" 
                value={formState.description}
                onChange={(e) => setFormState({ ...formState, description: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-default_due_day">Dia do Vencimento Padrão (1-31)</Label>
              <Input 
                id="edit-default_due_day" 
                type="number"
                min="1"
                max="31"
                placeholder="Ex: 20" 
                value={formState.default_due_day}
                onChange={(e) => setFormState({ ...formState, default_due_day: e.target.value })}
              />
            </div>
            <div className="flex justify-end space-x-2 pt-4">
              <Button type="button" variant="outline" onClick={() => setEditingType(null)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={updateObligationType.isPending || !formState.name}>
                {updateObligationType.isPending ? "Salvando..." : "Salvar Alterações"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmModal
        open={!!deleteData}
        onOpenChange={(open) => !open && setDeleteData(null)}
        title="Confirmar ação"
        description={`Deseja realmente excluir o tipo de obrigação "${deleteData?.name}"? Essa ação não pode ser desfeita.`}
        confirmText="Sim, excluir"
        onConfirm={confirmDelete}
        isPending={deleteObligationType.isPending}
      />
    </div>
  );
}
