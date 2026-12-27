import { Link, useLocation } from "@tanstack/react-router";
import {
  Building2,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  Rocket,
  Settings,
  UserPlus,
  Webhook,
  ExternalLink,
  ClipboardList,
} from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger, SheetClose } from "@/components/ui/sheet";
import { signOutSuperadmin } from "@/lib/auth/superadmin-client";
import { KortzoBrand } from "@/components/kortzo-brand";
import { toast } from "sonner";

const groups = [
  {
    title: "Seu negócio",
    items: [
      { to: "/master/painel", label: "Visão geral", icon: LayoutDashboard },
      { to: "/master/listaBarbearias", label: "Barbearias", icon: Building2 },
      { to: "/master/novaBarbearia", label: "Cadastrar barbearia", icon: UserPlus },
      { to: "/master/planos", label: "Planos e ofertas", icon: Package },
      { to: "/master/assinaturas", label: "Assinaturas", icon: CreditCard },
    ],
  },
  {
    title: "Estrutura do software",
    items: [
      { to: "/master/conexoes", label: "WhatsApp e IA", icon: MessageCircle },
      { to: "/master/cobranca", label: "Checkouts e eventos", icon: Webhook },
      { to: "/master/configuracoes", label: "Marca e acessos", icon: Settings },
      { to: "/master/auditoria", label: "Histórico administrativo", icon: ClipboardList },
      { to: "/master/implantacao", label: "Guia de implantação", icon: Rocket },
    ],
  },
];

export function MasterNavigation() {
  const { pathname } = useLocation();
  const nav = (mobile = false) => (
    <>
      <div className="border-b border-sidebar-border p-5">
        <KortzoBrand tone="dark" size="md" subtitle="Superadmin" />
      </div>
      <nav aria-label="Administração" className="flex-1 space-y-6 overflow-y-auto p-3">
        {groups.map((group) => (
          <div key={group.title}>
            <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-sidebar-bg-foreground/45">
              {group.title}
            </p>
            {group.items.map((item) => {
              const active = pathname === item.to;
              const link = (
                <Link
                  to={item.to as never}
                  aria-current={active ? "page" : undefined}
                  className={`mb-1 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
                    active
                      ? "bg-brand text-brand-foreground font-semibold shadow-sm"
                      : "text-sidebar-bg-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-bg-foreground"
                  }`}
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
              return mobile ? (
                <SheetClose asChild key={item.to}>
                  {link}
                </SheetClose>
              ) : (
                <div key={item.to}>{link}</div>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="space-y-2 border-t border-sidebar-border p-4">
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-sidebar-bg-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-bg-foreground"
        >
          <ExternalLink className="h-4 w-4" /> Abrir site público
        </a>
        <button
          type="button"
          onClick={() =>
            signOutSuperadmin().catch(() => toast.error("Não foi possível sair. Tente novamente."))
          }
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-sidebar-bg-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-bg-foreground"
        >
          <LogOut className="h-4 w-4" /> Sair do superadmin
        </button>
      </div>
    </>
  );
  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-sidebar-bg text-sidebar-bg-foreground lg:flex">
        {nav()}
      </aside>
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between bg-sidebar-bg px-4 text-sidebar-bg-foreground lg:hidden">
        <KortzoBrand tone="dark" size="sm" subtitle="Superadmin" />
        <Sheet>
          <SheetTrigger asChild>
            <button
              aria-label="Abrir menu do superadmin"
              className="rounded-lg p-2 hover:bg-sidebar-accent"
            >
              <Menu />
            </button>
          </SheetTrigger>
          <SheetContent
            side="left"
            className="flex w-72 flex-col gap-0 border-0 bg-sidebar-bg p-0 text-sidebar-bg-foreground"
          >
            <SheetTitle className="sr-only">Superadmin</SheetTitle>
            {nav(true)}
          </SheetContent>
        </Sheet>
      </header>
    </>
  );
}
