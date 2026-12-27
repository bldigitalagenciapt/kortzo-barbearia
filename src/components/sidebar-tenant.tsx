import { Link, useLocation } from "@tanstack/react-router";
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  Scissors,
  UserCog,
  DollarSign,
  Briefcase,
  BarChart3,
  Sparkles,
  Settings,
  LogOut,
  Shield,
  Package,
  Receipt,
  Bell,
  Crown,
  MessageCircle,
  CalendarClock,
  KeyRound,
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { KortzoBrand } from "@/components/kortzo-brand";

const GROUPS = [
  {
    label: "Principal",
    items: [
      { to: "/app/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { to: "/app/agenda", label: "Agenda", icon: CalendarDays },
      { to: "/app/comandas", label: "Comandas", icon: Receipt },
      { to: "/app/clientes", label: "Clientes", icon: Users },
      { to: "/app/servicos", label: "Serviços", icon: Scissors },
      { to: "/app/produtos", label: "Produtos", icon: Package },
      { to: "/app/profissionais", label: "Profissionais", icon: UserCog },
    ],
  },
  {
    label: "Operacional",
    items: [
      { to: "/app/whatsapp", label: "WhatsApp", icon: MessageCircle, badge: "Novo" },
      { to: "/app/lista-espera", label: "Bloqueios e espera", icon: CalendarClock },
      { to: "/app/lembretes", label: "Lembretes", icon: Bell },
      { to: "/app/clube", label: "Clube", icon: Crown },
      { to: "/app/financeiro", label: "Financeiro", icon: DollarSign },
      { to: "/app/relatorios", label: "Relatórios", icon: BarChart3 },
      { to: "/app/aigrowth", label: "Oportunidades", icon: Sparkles, badge: "Dados" },
    ],
  },
  {
    label: "Gestão",
    items: [
      { to: "/app/equipe", label: "Equipe", icon: Briefcase },
      { to: "/app/configuracoes", label: "Configurações", icon: Settings },
    ],
  },
] as const;

export function SidebarTenant({ companyName }: { companyName?: string }) {
  const location = useLocation();
  const { signOut, isSuperAdmin } = useAuth();
  return (
    <aside
      className="hidden lg:flex w-60 shrink-0 min-h-screen flex-col bg-sidebar-bg text-sidebar-bg-foreground"
    >
      <div className="px-4 py-5 border-b border-sidebar-border">
        <KortzoBrand
          tone="dark"
          size="sm"
          caption={companyName}
          subtitle={companyName ? undefined : "Gestão de Barbearia"}
        />
      </div>
      <nav className="flex-1 px-2 py-3 space-y-4 overflow-y-auto">
        {GROUPS.map((g) => (
          <div key={g.label}>
            <p className="px-3 mb-1.5 text-[10px] uppercase tracking-wider text-sidebar-bg-foreground/45 font-semibold">
              {g.label}
            </p>
            <div className="space-y-0.5">
              {g.items.map((it) => {
                const active =
                  location.pathname === it.to || location.pathname.startsWith(it.to + "/");
                return (
                  <Link
                    key={it.to}
                    to={it.to}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition ${
                      active
                        ? "bg-sidebar-accent text-sidebar-accent-foreground border-l-2 border-brand font-medium"
                        : "text-sidebar-bg-foreground/70 hover:text-sidebar-bg-foreground hover:bg-sidebar-accent/60"
                    }`}
                  >
                    <it.icon className={`w-4 h-4 ${active ? "text-brand" : ""}`} />
                    <span className="flex-1">{it.label}</span>
                    {"badge" in it && it.badge && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-brand text-brand-foreground font-semibold">
                        {it.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
        {isSuperAdmin && (
          <Link
            to="/superadmin"
            reloadDocument
            className="flex items-center gap-2.5 px-3 py-2 mx-1 rounded-md text-sm bg-brand/20 text-brand-bronze hover:bg-brand/30"
          >
            <Shield className="w-4 h-4" /> Master Panel
          </Link>
        )}
      </nav>
      <div className="p-3 border-t border-sidebar-border space-y-1">
        <Link
          to="/app/configuracoes"
          search={{ tab: "conta" }}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm text-sidebar-bg-foreground/70 hover:text-sidebar-bg-foreground hover:bg-sidebar-accent/60"
        >
          <KeyRound className="w-4 h-4" /> Alterar senha
        </Link>
        <button
          onClick={() => signOut()}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm text-sidebar-bg-foreground/70 hover:text-sidebar-bg-foreground hover:bg-sidebar-accent/60"
        >
          <LogOut className="w-4 h-4" /> Sair
        </button>
      </div>
    </aside>
  );
}
