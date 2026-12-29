import { Home, Users, Calendar, ShieldAlert, ClipboardList, Wallet, Receipt } from "lucide-react";
import { Link, useLocation } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

const mobileNavItems = [
  { title: "Painel", url: "/", icon: Home },
  { title: "Caixa", url: "/financeiro", icon: Wallet },
  { title: "Despesas", url: "/despesas", icon: Receipt },
  { title: "Tarefas", url: "/tarefas", icon: ClipboardList },
  { title: "Clientes", url: "/clientes", icon: Users },
  { title: "Agenda", url: "/calendario", icon: Calendar },
  { title: "Retenções", url: "/retencoes", icon: ShieldAlert },
];

export function MobileNav() {
  const location = useLocation();

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 flex h-16 w-full items-center justify-around border-t border-border bg-background pb-safe">
      {mobileNavItems.map((item) => {
        const isActive = item.url === "/" ? location.pathname === "/" : location.pathname.startsWith(item.url);
        return (
          <Link
            key={item.title}
            to={item.url}
            className={cn(
              "flex flex-col items-center justify-center min-w-[44px] min-h-[44px] px-0.5 py-1 flex-1 text-[9px] tracking-tight font-medium transition-colors",
              isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <item.icon className={cn("mb-1 h-4 w-4", isActive && "fill-primary/20")} />
            <span className="truncate w-full text-center">{item.title}</span>
          </Link>
        );
      })}
    </nav>
  );
}
