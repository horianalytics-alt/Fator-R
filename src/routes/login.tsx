import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { UNAUTHORIZED_ACCESS_MESSAGE, useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Lock, MailCheck } from "lucide-react";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): { erro?: string } => {
    return typeof search["erro"] === "string" ? { erro: search["erro"] } : {};
  },
  component: LoginPage,
});

function LoginPage() {
  const {
    signIn,
    resetPasswordForEmail,
    user,
    isLoading: isAuthLoading,
    isPasswordRecovery,
    unauthorizedError,
    clearUnauthorizedError,
  } = useAuth();
  const navigate = useNavigate();
  const search = Route.useSearch();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const [isRecoveryMode, setIsRecoveryMode] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [isSendingRecovery, setIsSendingRecovery] = useState(false);
  const [recoverySent, setRecoverySent] = useState(false);

  useEffect(() => {
    if (unauthorizedError || search.erro === "nao-autorizado") {
      toast.error(UNAUTHORIZED_ACCESS_MESSAGE, { id: "unauthorized-access" });
      if (unauthorizedError) {
        clearUnauthorizedError();
      }
      if (search.erro === "nao-autorizado") {
        navigate({ to: "/login", search: {}, replace: true });
      }
    }
  }, [unauthorizedError, search.erro, clearUnauthorizedError, navigate]);

  useEffect(() => {
    if (!isAuthLoading && isPasswordRecovery) {
      navigate({ to: "/redefinir-senha" });
    } else if (user && !isAuthLoading) {
      navigate({ to: "/" });
    }
  }, [user, isAuthLoading, isPasswordRecovery, navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error("Por favor, preencha todos os campos.");
      return;
    }

    setIsLoading(true);
    try {
      const { error } = await signIn(email, password);
      if (error) {
        throw error;
      }
      toast.success("Login realizado com sucesso!");
      navigate({ to: "/" });
    } catch (error: unknown) {
      console.error(error);
      const message =
        error instanceof Error
          ? error.message
          : "Erro ao realizar login. Verifique suas credenciais.";
      if (message === UNAUTHORIZED_ACCESS_MESSAGE) {
        toast.error(message, { id: "unauthorized-access" });
      } else {
        toast.error(message);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenRecovery = () => {
    setRecoveryEmail(email);
    setRecoverySent(false);
    setIsRecoveryMode(true);
  };

  const handleBackToLogin = () => {
    if (recoveryEmail) {
      setEmail(recoveryEmail);
    }
    setRecoverySent(false);
    setIsRecoveryMode(false);
  };

  const handleSendRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetEmail = recoveryEmail.trim();
    if (!targetEmail) {
      toast.error("Por favor, informe seu e-mail.");
      return;
    }

    setIsSendingRecovery(true);
    try {
      const { error } = await resetPasswordForEmail(targetEmail);
      if (error) {
        throw error;
      }
      setRecoverySent(true);
      toast.success("E-mail de recuperação enviado!");
    } catch (error: unknown) {
      console.error(error);
      const message =
        error instanceof Error ? error.message : "Não foi possível enviar o e-mail de recuperação.";
      toast.error(message);
    } finally {
      setIsSendingRecovery(false);
    }
  };

  if (isAuthLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-2">
          <CardTitle className="text-3xl font-bold tracking-tight">
            {isRecoveryMode ? "Recuperar Senha" : "Painel Contábil"}
          </CardTitle>
          <CardDescription>
            {isRecoveryMode
              ? "Informe seu e-mail para receber o link de criação ou redefinição de senha"
              : "Entre com suas credenciais para acessar o sistema"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isRecoveryMode ? (
            recoverySent ? (
              <div className="space-y-4">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-100">
                  <div className="flex items-start gap-3">
                    <MailCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <div className="space-y-1.5">
                      <p className="font-semibold">E-mail de confirmação enviado!</p>
                      <p className="text-emerald-900/90 dark:text-emerald-100/90">
                        Enviamos um link para{" "}
                        <span className="font-medium">{recoveryEmail.trim()}</span>. Abra o e-mail
                        recebido (confira também a caixa de spam ou lixo eletrônico) e clique no
                        link para criar ou redefinir sua senha.
                      </p>
                    </div>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full min-h-[44px]"
                  onClick={handleBackToLogin}
                >
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Voltar para o login
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSendRecovery} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="recovery-email">Email</Label>
                  <Input
                    id="recovery-email"
                    type="email"
                    placeholder="seu@email.com"
                    value={recoveryEmail}
                    onChange={(e) => setRecoveryEmail(e.target.value)}
                    required
                    className="text-base sm:text-sm"
                  />
                </div>
                <Button type="submit" className="w-full min-h-[44px]" disabled={isSendingRecovery}>
                  {isSendingRecovery ? "Enviando..." : "Enviar e-mail de recuperação"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full min-h-[44px]"
                  onClick={handleBackToLogin}
                  disabled={isSendingRecovery}
                >
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Voltar para o login
                </Button>
              </form>
            )
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="seu@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="text-base sm:text-sm"
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Senha</Label>
                  <button
                    type="button"
                    onClick={handleOpenRecovery}
                    className="text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded-sm"
                  >
                    Esqueci minha senha
                  </button>
                </div>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="text-base sm:text-sm"
                />
              </div>
              <Button type="submit" className="w-full h-11" disabled={isLoading}>
                {isLoading ? "Entrando..." : "Entrar"}
              </Button>
              <p className="text-xs text-center text-muted-foreground pt-1">
                Primeiro acesso sem senha definida? Use{" "}
                <button
                  type="button"
                  onClick={handleOpenRecovery}
                  className="text-primary font-medium hover:underline"
                >
                  Esqueci minha senha
                </button>{" "}
                com seu e-mail cadastrado para definir sua senha por e-mail.
              </p>
            </form>
          )}
        </CardContent>
        <CardFooter className="justify-center border-t py-3.5 text-center">
          <p className="text-xs text-muted-foreground flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 shrink-0" />
            Acesso exclusivo para usuários autorizados do escritório.
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}
