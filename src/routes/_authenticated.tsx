import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { AppLayout } from "@/components/layout/app-layout";

export const Route = createFileRoute("/_authenticated")({
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const { user, isLoading, isPasswordRecovery, unauthorizedError } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoading && !user) {
      if (unauthorizedError) {
        navigate({ to: "/login", search: { erro: "nao-autorizado" } });
      } else {
        navigate({ to: "/login" });
      }
    } else if (!isLoading && isPasswordRecovery) {
      navigate({ to: "/redefinir-senha" });
    }
  }, [user, isLoading, isPasswordRecovery, unauthorizedError, navigate]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!user || isPasswordRecovery) {
    return null; // Will redirect in useEffect
  }

  return (
    <AppLayout>
      <Outlet />
    </AppLayout>
  );
}
