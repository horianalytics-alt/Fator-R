import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import type { User, Session } from "@supabase/supabase-js";

export const UNAUTHORIZED_ACCESS_MESSAGE =
  "Acesso restrito: este e-mail não tem permissão para acessar o painel.";

// Mantém o estado de erro entre navegações SPA caso o redirecionamento aconteça antes do /login montar
let pendingUnauthorizedError: string | null = null;

type AuthorizedEmailsClient = {
  from: (table: string) => {
    select: (columns: string) => {
      eq: (
        column: string,
        value: string,
      ) => {
        maybeSingle: () => Promise<{ data: { email: string } | null; error: unknown }>;
      };
    };
  };
};

async function isEmailAuthorized(email: string | undefined): Promise<boolean> {
  if (!email) return false;

  try {
    const client = supabase as unknown as AuthorizedEmailsClient;
    const { data, error } = await client
      .from("authorized_emails")
      .select("email")
      .eq("email", email.trim().toLowerCase())
      .maybeSingle();

    // Graceful fallback: se a tabela ainda não existe (antes da migration) ou houver erro, não bloqueia
    if (error) {
      return true;
    }

    return data !== null;
  } catch {
    return true;
  }
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [unauthorizedError, setUnauthorizedError] = useState<string | null>(
    () => pendingUnauthorizedError,
  );

  const clearUnauthorizedError = useCallback(() => {
    pendingUnauthorizedError = null;
    setUnauthorizedError(null);
  }, []);

  useEffect(() => {
    let isMounted = true;
    let verificationSequence = 0;

    const applySession = async (currentSession: Session | null, event?: string) => {
      const seq = ++verificationSequence;

      if (event === "PASSWORD_RECOVERY") {
        if (isMounted) setIsPasswordRecovery(true);
      } else if (event === "SIGNED_OUT") {
        if (isMounted) setIsPasswordRecovery(false);
      }

      if (!currentSession?.user) {
        if (isMounted && seq === verificationSequence) {
          setSession(null);
          setUser(null);
          setIsLoading(false);
        }
        return;
      }

      const authorized = await isEmailAuthorized(currentSession.user.email);

      if (!isMounted || seq !== verificationSequence) {
        return;
      }

      if (!authorized) {
        pendingUnauthorizedError = UNAUTHORIZED_ACCESS_MESSAGE;
        setUnauthorizedError(UNAUTHORIZED_ACCESS_MESSAGE);
        setIsPasswordRecovery(false);
        setSession(null);
        setUser(null);
        setIsLoading(false);
        await supabase.auth.signOut();
        return;
      }

      pendingUnauthorizedError = null;
      setUnauthorizedError(null);
      setSession(currentSession);
      setUser(currentSession.user);
      setIsLoading(false);
    };

    // Get initial session
    const getInitialSession = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;

        await applySession(data.session);
      } catch (error) {
        console.error("Error getting session:", error);
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    getInitialSession();

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, currentSession) => {
      // Executa fora do lock interno do callback de auth do Supabase
      setTimeout(() => {
        void applySession(currentSession, event);
      }, 0);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    clearUnauthorizedError();
    const result = await supabase.auth.signInWithPassword({ email, password });

    if (result.error || !result.data.user) {
      return result;
    }

    const authorized = await isEmailAuthorized(result.data.user.email);
    if (!authorized) {
      pendingUnauthorizedError = UNAUTHORIZED_ACCESS_MESSAGE;
      setUnauthorizedError(UNAUTHORIZED_ACCESS_MESSAGE);
      await supabase.auth.signOut();
      return {
        data: { user: null, session: null },
        error: new Error(UNAUTHORIZED_ACCESS_MESSAGE),
      };
    }

    return result;
  };

  const signUp = async (_email: string, _password: string) => {
    return {
      data: { user: null, session: null },
      error: new Error("Cadastro público desativado."),
    };
  };

  const signOut = async () => {
    return supabase.auth.signOut();
  };

  const resetPasswordForEmail = async (email: string) => {
    const redirectTo =
      typeof window !== "undefined" ? `${window.location.origin}/redefinir-senha` : undefined;

    return supabase.auth.resetPasswordForEmail(
      email.trim(),
      redirectTo ? { redirectTo } : undefined,
    );
  };

  const updatePassword = async (newPassword: string) => {
    const result = await supabase.auth.updateUser({ password: newPassword });
    if (!result.error) {
      setIsPasswordRecovery(false);
    }
    return result;
  };

  const clearPasswordRecovery = () => {
    setIsPasswordRecovery(false);
  };

  return {
    user,
    session,
    isLoading,
    isPasswordRecovery,
    isUnauthorized: Boolean(unauthorizedError),
    unauthorizedError,
    clearUnauthorizedError,
    signIn,
    signUp,
    signOut,
    resetPasswordForEmail,
    updatePassword,
    clearPasswordRecovery,
  };
}
