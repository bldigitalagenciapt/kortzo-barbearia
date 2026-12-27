import { Link, useLocation } from "@tanstack/react-router";
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  CalendarDays,
  CreditCard,
  Crown,
  DollarSign,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  CalendarClock,
  Package,
  Plus,
  Receipt,
  Scissors,
  Settings,
  Shield,
  Sparkles,
  UserCog,
  Users,
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { KortzoBrand } from "@/components/kortzo-brand";

type PanelMode = "tenant" | "demo" | "master";

const tenantItems = [
  { to: "/app/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/app/agenda", label: "Agenda", icon: CalendarDays },
  { to: "/app/comandas", label: "Comandas", icon: Receipt },
  { to: "/app/clientes", label: "Clientes", icon: Users },
  { to: "/app/servicos", label: "Serviços", icon: Scissors },
  { to: "/app/produtos", label: "Produtos", icon: Package },
  { to: "/app/profissionais", label: "Profissionais", icon: UserCog },
  { to: "/app/whatsapp", label: "WhatsApp", icon: MessageCircle },
  { to: "/app/lista-espera", label: "Bloqueios e espera", icon: CalendarClock },
  { to: "/app/lembretes", label: "Lembretes", icon: Bell },
  { to: "/app/clube", label: "Clube", icon: Crown },
  { to: "/app/financeiro", label: "Financeiro", icon: DollarSign },
  { to: "/app/relatorios", label: "Relatórios", icon: BarChart3 },
  { to: "/app/aigrowth", label: "Oportunidades", icon: Sparkles },
  { to: "/app/equipe", label: "Equipe", icon: Briefcase },
  { to: "/app/configuracoes", label: "Configurações", icon: Settings },
];

const demoItems = [
  { to: "/demo/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/demo/agenda", label: "Agenda", icon: CalendarDays },
  { to: "/demo/operacao", label: "Operação", icon: Receipt },
  { to: "/demo/clientes", label: "Clientes", icon: Users },
  { to: "/demo/servicos", label: "Serviços", icon: Scissors },
  { to: "/demo/profissionais", label: "Profissionais", icon: UserCog },
  { to: "/demo/financeiro", label: "Financeiro", icon: DollarSign },
  { to: "/demo/whatsapp", label: "WhatsApp", icon: MessageCircle },
  { to: "/demo/relatorios", label: "Relatórios", icon: BarChart3 },
  { to: "/demo/aigrowth", label: "Oportunidades", icon: Sparkles },
  { to: "/demo/equipe", label: "Equipe", icon: Briefcase },
  { to: "/demo/configuracoes", label: "Configurações", icon: Settings },
];

const masterItems = [
  { to: "/master/painel", label: "Painel", icon: LayoutDashboard },
  { to: "/master/listaBarbearias", label: "Barbearias", icon: Building2 },
  { to: "/master/assinaturas", label: "Assinaturas", icon: CreditCard },
  { to: "/master/planos", label: "Planos", icon: Package },
  { to: "/master/novaBarbearia", label: "Nova Barbearia", icon: Plus },
  { to: "/master/configuracoes", label: "Configurações", icon: Settings },
];

export function MobilePanelNav({ mode, title }: { mode: PanelMode; title?: string }) {
  const location = useLocation();
  const { signOut, isSuperAdmin } = useAuth();
  const items = mode === "tenant" ? tenantItems : mode === "demo" ? demoItems : masterItems;
  const isMaster = mode === "master";
  const subtitle =
    mode === "demo" ? "Demonstração" : isMaster ? "SuperAdmin" : "Painel da barbearia";
  const panelTitle =
    title ||
    (mode === "demo" ? "Barbearia Excellence" : isMaster ? "Kortzo Master" : "Kortzo");

  return (
    <header
      className="lg:hidden sticky top-0 z-40 h-14 px-4 flex items-center justify-between bg-sidebar-bg text-sidebar-bg-foreground border-b border-sidebar-border"
    >
      <KortzoBrand
        tone="dark"
        size="sm"
        caption={title ? panelTitle : undefined}
        subtitle={title ? undefined : subtitle}
      />

      <Sheet>
        <SheetTrigger asChild>
          <button
            type="button"
            className="w-10 h-10 rounded-lg border border-sidebar-border bg-sidebar-accent/50 hover:bg-sidebar-accent flex items-center justify-center"
            aria-label="Abrir menu"
          >
            <Menu className="w-5 h-5" />
          </button>
        </SheetTrigger>
        <SheetContent
          side="left"
          className="w-[88vw] max-w-sm p-0 border-0 bg-sidebar-bg text-sidebar-bg-foreground"
        >
          <SheetTitle className="sr-only">Navegação</SheetTitle>
          <div className="px-5 py-5 border-b border-sidebar-border">
            <KortzoBrand tone="dark" size="sm" caption={title ? panelTitle : undefined} subtitle={subtitle} />
          </div>
          <nav className="p-3 space-y-1 overflow-y-auto max-h-[calc(100vh-144px)]">
            {items.map((item) => {
              const active =
                location.pathname === item.to || location.pathname.startsWith(item.to + "/");
              return (
                <SheetClose asChild key={item.to}>
                  <Link
                    to={item.to as never}
                    className={`flex items-center gap-3 px-3 py-3 rounded-xl text-sm transition ${
                      active
                        ? "bg-sidebar-accent text-sidebar-accent-foreground border-l-2 border-brand font-medium"
                        : "text-sidebar-bg-foreground/70 hover:text-sidebar-bg-foreground hover:bg-sidebar-accent/60"
                    }`}
                  >
                    <item.icon className={`w-4 h-4 ${active ? "text-brand" : ""}`} />
                    <span>{item.label}</span>
                  </Link>
                </SheetClose>
              );
            })}
            {mode === "tenant" && isSuperAdmin && (
              <SheetClose asChild>
                <Link
                  to="/superadmin"
                  reloadDocument
                  className="flex items-center gap-3 px-3 py-3 rounded-xl text-sm bg-brand/20 text-brand-bronze"
                >
                  <Shield className="w-4 h-4" /> SuperAdmin
                </Link>
              </SheetClose>
            )}
            {mode === "master" && (
              <SheetClose asChild>
                <Link
                  to="/app/dashboard"
                  className="flex items-center gap-3 px-3 py-3 rounded-xl text-sm text-sidebar-bg-foreground/70 hover:bg-sidebar-accent/60"
                >
                  <ArrowLeft className="w-4 h-4" /> Voltar à barbearia
                </Link>
              </SheetClose>
            )}
          </nav>
          <div className="absolute inset-x-0 bottom-0 p-3 border-t border-sidebar-border">
            {mode === "demo" ? (
              <SheetClose asChild>
                <Link
                  to="/entrar"
                  search={{ tab: "signup" }}
                  className="block text-center w-full px-3 py-2.5 rounded-lg text-sm font-semibold bg-brand text-brand-foreground"
                >
                  Criar minha conta
                </Link>
              </SheetClose>
            ) : (
              <div className="space-y-1">
                {mode === "tenant" && (
                  <SheetClose asChild>
                    <Link
                      to="/app/configuracoes"
                      search={{ tab: "conta" }}
                      className="w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm text-sidebar-bg-foreground/70 hover:text-sidebar-bg-foreground hover:bg-sidebar-accent/60"
                    >
                      <KeyRound className="w-4 h-4" /> Alterar senha
                    </Link>
                  </SheetClose>
                )}
                <button
                  type="button"
                  onClick={() => signOut()}
                  className="w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm text-sidebar-bg-foreground/70 hover:text-sidebar-bg-foreground hover:bg-sidebar-accent/60"
                >
                  <LogOut className="w-4 h-4" /> Sair
                </button>
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </header>
  );
}
