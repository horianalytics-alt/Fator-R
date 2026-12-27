import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/lib/supabase";
import type { EmailOtpType } from "@supabase/supabase-js";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { AlertCircle, ArrowLeft, Eye, EyeOff, KeyRound, MailCheck } from "lucide-react";

export const Route = createFileRoute("/redefinir-senha")({
  component: RedefinirSenhaPage,
});

function RedefinirSenhaPage() {
  const {
    user,
    session,
    isLoading: isAuthLoading,
    updatePassword,
    resetPasswordForEmail,
    clearPasswordRecovery,
  } = useAuth();
  const navigate = useNavigate();

  const [isCheckingToken, setIsCheckingToken] = useState(true);
  const [urlError, setUrlError] = useState<string | null>(null);
  const verifyAttemptedRef = useRef(false);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [resendEmail, setResendEmail] = useState("");
  const [isResending, setIsResending] = useState(false);
  const [resendSent, setResendSent] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const searchParams = new URLSearchParams(window.location.search);
    const hashString = window.location.hash.startsWith("#")
      ? window.location.hash.slice(1)
      : window.location.hash;
    const hashParams = new URLSearchParams(hashString);

    const errorParam = searchParams.get("error") || hashParams.get("error");
    const errorDescription =
      searchParams.get("error_description") || hashParams.get("error_description");

    if (errorParam || errorDescription) {
      const friendlyMessage = errorDescription
        ? decodeURIComponent(errorDescription.replace(/\+/g, " "))
        : "O link de redefinição é inválido ou expirou.";
      setUrlError(friendlyMessage);
      setIsCheckingToken(false);
      return;
    }

    if (isAuthLoading) return;

    const tokenHash = searchParams.get("token_hash");
    const type = searchParams.get("type");

    if (!session && tokenHash && type && !verifyAttemptedRef.current) {
      verifyAttemptedRef.current = true;
      setIsCheckingToken(true);

      supabase.auth
        .verifyOtp({
          token_hash: tokenHash,
          type: type as EmailOtpType,
        })
        .then(({ error }) => {
          if (error) {
            console.error("Error verifying OTP token:", error);
            setUrlError("Link de confirmação inválido ou expirado. Solicite um novo e-mail.");
          }
        })
        .catch((err) => {
          console.error("Unexpected error verifying OTP token:", err);
          setUrlError("Não foi possível validar o link. Solicite um novo e-mail.");
        })
        .finally(() => {
          setIsCheckingToken(false);
        });
      return;
    }

    setIsCheckingToken(false);
  }, [isAuthLoading, session]);

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword.length < 6) {
      toast.error("A senha deve ter pelo menos 6 caracteres.");
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error("As senhas não coincidem.");
      return;
    }

    setIsSaving(true);
    try {
      const { error } = await updatePassword(newPassword);
      if (error) {
        throw error;
      }
      toast.success("Senha definida com sucesso!");
      navigate({ to: "/" });
    } catch (error: unknown) {
      console.error(error);
      const message = error instanceof Error ? error.message : "Erro ao definir a nova senha.";
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleResendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetEmail = resendEmail.trim();
    if (!targetEmail) {
      toast.error("Por favor, informe seu e-mail.");
      return;
    }

    setIsResending(true);
    try {
      const { error } = await resetPasswordForEmail(targetEmail);
      if (error) {
        throw error;
      }
      setResendSent(true);
      toast.success("E-mail de recuperação enviado!");
    } catch (error: unknown) {
      console.error(error);
      const message =
        error instanceof Error ? error.message : "Não foi possível enviar o e-mail de recuperação.";
      toast.error(message);
    } finally {
      setIsResending(false);
    }
  };

  const handleGoToLogin = () => {
    clearPasswordRecovery();
    navigate({ to: "/login" });
  };

  if (isAuthLoading || isCheckingToken) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  const hasActiveSession = Boolean((user || session) && !urlError);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-2">
          <div className="mx-auto h-10 w-10 rounded-full bg-primary/10 text-primary flex items-center justify-center">
            <KeyRound className="h-5 w-5" />
          </div>
          <CardTitle className="text-2xl font-bold tracking-tight">
            {hasActiveSession ? "Definir / Redefinir Senha" : "Link Inválido ou Expirado"}
          </CardTitle>
          <CardDescription>
            {hasActiveSession
              ? user?.email
                ? `Defina uma nova senha de acesso para ${user.email}`
                : "Escolha uma nova senha segura para acessar o sistema"
              : "Não encontramos uma sessão ativa de redefinição para este link."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {hasActiveSession ? (
            <form onSubmit={handleSavePassword} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="new-password">Nova senha</Label>
                <div className="relative">
                  <Input
                    id="new-password"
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
                <Label htmlFor="confirm-password">Confirmar nova senha</Label>
                <div className="relative">
                  <Input
                    id="confirm-password"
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

              <Button type="submit" className="w-full min-h-[44px]" disabled={isSaving}>
                {isSaving ? "Salvando..." : "Salvar senha e entrar"}
              </Button>
            </form>
          ) : (
            <div className="space-y-5">
              <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
                <div className="flex items-start gap-3">
                  <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      Sessão de redefinição não encontrada ou link expirado
                    </p>
                    {urlError && <p className="text-xs opacity-90">{urlError}</p>}
                  </div>
                </div>
              </div>

              {resendSent ? (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-100">
                  <div className="flex items-start gap-3">
                    <MailCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-semibold">Novo e-mail enviado!</p>
                      <p className="text-xs opacity-90">
                        Confira sua caixa de entrada e spam para acessar o novo link de redefinição.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleResendEmail} className="space-y-3">
                  <div className="space-y-2">
                    <Label htmlFor="resend-email">Solicitar novo link por e-mail</Label>
                    <Input
                      id="resend-email"
                      type="email"
                      placeholder="seu@email.com"
                      value={resendEmail}
                      onChange={(e) => setResendEmail(e.target.value)}
                      required
                      className="text-base sm:text-sm"
                    />
                  </div>
                  <Button type="submit" className="w-full min-h-[44px]" disabled={isResending}>
                    {isResending ? "Enviando..." : "Enviar novo e-mail de recuperação"}
                  </Button>
                </form>
              )}

              <Button
                type="button"
                variant="outline"
                className="w-full min-h-[44px]"
                onClick={handleGoToLogin}
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Ir para o Login
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
