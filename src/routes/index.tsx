import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowRight,
  BarChart3,
  Bot,
  CalendarCheck,
  Check,
  Menu,
  MessageCircle,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { KortzoBrand } from "@/components/kortzo-brand";
import { LandingPlansSection } from "@/components/landing-plans";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "KORTZO — Agendamento Inteligente e IA para Barbearias" },
      {
        name: "description",
        content:
          "Transforme sua barbearia com agendamento inteligente, lembretes no WhatsApp, atendente com IA, gestão de clientes e relatórios.",
      },
      {
        property: "og:title",
        content: "KORTZO — Transforme sua barbearia com agendamento inteligente e IA",
      },
      {
        property: "og:description",
        content:
          "Agenda online 24h, gestão de clientes, lembretes no WhatsApp e atendente com IA para manter suas cadeiras cheias.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LandingPage,
});

const PILLARS = [
  {
    icon: CalendarCheck,
    title: "Agenda Online 24h",
    text: "Clientes escolhem serviço, barbeiro e horário pelo link, sem baixar aplicativo.",
  },
  {
    icon: Bot,
    title: "Atendente com IA",
    text: "Responde no WhatsApp a qualquer hora e fecha agendamentos enquanto você corta.",
  },
  {
    icon: MessageCircle,
    title: "Lembretes no WhatsApp",
    text: "Confirmações automáticas que reduzem faltas e evitam cadeiras vazias.",
  },
  {
    icon: Users,
    title: "Clientes e Relatórios",
    text: "Histórico completo de visitas e indicadores claros para crescer com previsibilidade.",
  },
];

function scrollToPlans() {
  document.getElementById("planos")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function ScreenPreview({
  src,
  alt,
  dark = false,
}: {
  src: string;
  alt: string;
  dark?: boolean;
}) {
  return (
    <div
      className={`overflow-hidden rounded-2xl border shadow-[var(--shadow-elegant)] ${
        dark ? "border-sidebar-border bg-sidebar-bg" : "border-border bg-card"
      }`}
    >
      <div
        className={`flex h-9 items-center gap-1.5 border-b px-4 ${
          dark ? "border-sidebar-border bg-sidebar-accent" : "border-border bg-surface"
        }`}
      >
        <span className="h-2 w-2 rounded-full bg-brand" />
        <span className="h-2 w-2 rounded-full bg-brand-bronze/60" />
        <span className="h-2 w-2 rounded-full bg-muted-foreground/30" />
      </div>
      <img src={src} alt={alt} className="aspect-video w-full object-cover object-top" />
    </div>
  );
}

function LandingPage() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen overflow-x-hidden bg-background text-foreground selection:bg-brand-light selection:text-foreground">
      <header className="fixed inset-x-0 top-0 z-50 border-b border-border bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-5 lg:px-8">
          <KortzoBrand tone="light" size="md" subtitle="Gestão de Barbearia" />
          <nav className="hidden items-center gap-8 lg:flex">
            {[
              ["Agenda", "agenda"],
              ["WhatsApp e IA", "ia"],
              ["Gestão", "gestao"],
              ["Planos", "planos"],
            ].map(([label, id]) => (
              <a
                key={id}
                href={`#${id}`}
                className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground transition hover:text-foreground"
              >
                {label}
              </a>
            ))}
          </nav>
          <div className="hidden items-center gap-2 sm:flex">
            <Link to="/entrar">
              <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground">
                Entrar
              </Button>
            </Link>
            <Link to="/entrar" search={{ tab: "signup" }}>
              <Button size="sm" className="h-10 rounded-lg bg-brand px-5 font-bold text-brand-foreground hover:bg-brand-hover">
                Começar Agora <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
          <button
            type="button"
            aria-label="Abrir menu"
            className="grid h-10 w-10 place-items-center rounded-lg border border-border lg:hidden"
            onClick={() => setMobileOpen((open) => !open)}
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
        {mobileOpen && (
          <div className="border-t border-border bg-background px-5 py-5 lg:hidden">
            <div className="grid gap-3">
              <Link to="/entrar" search={{ tab: "signup" }} onClick={() => setMobileOpen(false)}>
                <Button className="w-full rounded-lg bg-brand font-bold text-brand-foreground hover:bg-brand-hover">
                  Começar Agora
                </Button>
              </Link>
              <Link to="/entrar" onClick={() => setMobileOpen(false)}>
                <Button variant="outline" className="w-full rounded-lg">
                  Entrar
                </Button>
              </Link>
            </div>
          </div>
        )}
      </header>

      <main>
        <section className="relative overflow-hidden bg-sidebar-bg pb-20 pt-[128px] text-sidebar-bg-foreground lg:pb-28 lg:pt-[152px]">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 lg:grid-cols-[0.95fr_1.05fr] lg:px-8">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-bronze">
                KORTZO · Gestão de Barbearia
              </p>
              <h1 className="mt-5 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
                Transforme sua barbearia com{" "}
                <span className="text-brand">agendamento inteligente e IA.</span>
              </h1>
              <p className="mt-6 max-w-xl text-base leading-8 text-sidebar-bg-foreground/75 sm:text-lg">
                Chega de perder clientes no WhatsApp e lidar com cadeiras vazias. A KORTZO organiza
                sua agenda online, envia lembretes automáticos e coloca um atendente com IA para
                marcar horários 24 horas por dia.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link to="/entrar" search={{ tab: "signup" }}>
                  <Button size="lg" className="h-12 w-full rounded-lg bg-brand px-7 font-bold text-brand-foreground hover:bg-brand-hover sm:w-auto">
                    Começar Agora <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </Link>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={scrollToPlans}
                  className="h-12 rounded-lg border-sidebar-border bg-transparent px-7 font-semibold text-sidebar-bg-foreground hover:bg-sidebar-accent hover:text-sidebar-bg-foreground"
                >
                  Ver Planos
                </Button>
              </div>
              <div className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-sidebar-bg-foreground/70">
                {["14 dias grátis para testar", "Sem app para o cliente", "Atendente IA no WhatsApp"].map((item) => (
                  <span key={item} className="inline-flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 text-brand" /> {item}
                  </span>
                ))}
              </div>
            </div>

            <ScreenPreview
              src="/lp/dashboard-real.png"
              alt="Painel KORTZO com indicadores de agenda, clientes e faturamento da barbearia"
              dark
            />
          </div>
        </section>

        <section className="border-b border-border bg-surface">
          <div className="mx-auto grid max-w-7xl divide-y divide-border px-5 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4 lg:px-8">
            {PILLARS.map((pillar) => (
              <div key={pillar.title} className="flex items-start gap-3.5 px-2 py-7 sm:px-5">
                <pillar.icon className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
                <div>
                  <h2 className="text-sm font-bold text-foreground">{pillar.title}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{pillar.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section id="agenda" className="scroll-mt-24 bg-background px-5 py-20 lg:px-8 lg:py-28">
          <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[1.08fr_0.92fr]">
            <ScreenPreview
              src="/lp/agenda-real.png"
              alt="Agenda online inteligente KORTZO por barbeiro e horário"
            />
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">Agenda Online</p>
              <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
                Agenda sempre organizada, sem conflito de horário.
              </h2>
              <p className="mt-5 text-base leading-8 text-muted-foreground">
                Seu cliente escolhe o serviço e o barbeiro disponível em segundos. Você acompanha a
                semana inteira da equipe, encaixes e confirmações em uma única tela.
              </p>
              <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                {[
                  "Link próprio de agendamento 24h",
                  "Horários por barbeiro e serviço",
                  "Bloqueios, folgas e encaixes",
                  "Confirmação em um clique",
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2.5 text-sm font-medium">
                    <Check className="h-4 w-4 shrink-0 text-brand" /> {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section id="ia" className="scroll-mt-24 bg-sidebar-bg px-5 py-20 text-sidebar-bg-foreground lg:px-8 lg:py-28">
          <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[0.92fr_1.08fr]">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">
                Plano Pro + IA
              </p>
              <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
                Lembretes de WhatsApp e Atendente com IA trabalhando por você.
              </h2>
              <p className="mt-5 text-base leading-8 text-sidebar-bg-foreground/75">
                Conecte o WhatsApp da sua barbearia por QR Code. O atendente com IA responde
                clientes na hora, tira dúvidas e agenda cortes automaticamente — enquanto os
                lembretes evitam faltas de última hora.
              </p>
              <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                {[
                  "Atendente com IA no WhatsApp 24/7",
                  "Lembretes automáticos antes do horário",
                  "Confirmação instantânea de reserva",
                  "Retomada de clientes inativos",
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2.5 text-sm font-medium text-sidebar-bg-foreground/90">
                    <Check className="h-4 w-4 shrink-0 text-brand" /> {item}
                  </li>
                ))}
              </ul>
              <Link to="/entrar" search={{ tab: "signup" }} className="mt-8 inline-block">
                <Button size="lg" className="h-12 rounded-lg bg-brand px-7 font-bold text-brand-foreground hover:bg-brand-hover">
                  Começar Agora <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </div>
            <ScreenPreview
              src="/lp/whatsapp-real.png"
              alt="Automação de WhatsApp e atendente com IA da KORTZO"
              dark
            />
          </div>
        </section>

        <section id="gestao" className="scroll-mt-24 bg-background px-5 py-20 lg:px-8 lg:py-28">
          <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[1.08fr_0.92fr]">
            <ScreenPreview
              src="/lp/operacao-real.png"
              alt="Gestão de clientes, atendimentos e relatórios na KORTZO"
            />
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">
                Clientes e Relatórios
              </p>
              <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
                Conheça seus clientes e enxergue seus números sem planilhas.
              </h2>
              <p className="mt-5 text-base leading-8 text-muted-foreground">
                Tenha o cadastro completo de cada cliente, histórico de cortes, frequência de retorno
                e relatórios claros de faturamento e ocupação para tomar decisões rápidas.
              </p>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-border bg-surface p-4">
                  <Users className="h-5 w-5 text-brand" />
                  <h3 className="mt-3 text-sm font-bold">Gestão de Clientes</h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Preferências, histórico de visitas e contato rápido em um só lugar.
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-surface p-4">
                  <BarChart3 className="h-5 w-5 text-brand" />
                  <h3 className="mt-3 text-sm font-bold">Relatórios Claros</h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Acompanhe atendimentos, ticket médio e serviços mais procurados.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <LandingPlansSection />

        <section className="bg-sidebar-bg px-5 py-20 text-sidebar-bg-foreground lg:px-8 lg:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-5xl">
              Pronto para transformar sua barbearia com a KORTZO?
            </h2>
            <p className="mt-4 text-base leading-relaxed text-sidebar-bg-foreground/75">
              Crie sua conta agora, configure seus serviços e comece a receber agendamentos com
              inteligência artificial.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link to="/entrar" search={{ tab: "signup" }}>
                <Button size="lg" className="h-12 w-full rounded-lg bg-brand px-8 font-bold text-brand-foreground hover:bg-brand-hover sm:w-auto">
                  Começar Agora <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
              <Link to="/demo/dashboard">
                <Button
                  size="lg"
                  variant="outline"
                  className="h-12 w-full rounded-lg border-sidebar-border bg-transparent px-8 font-semibold text-sidebar-bg-foreground hover:bg-sidebar-accent hover:text-sidebar-bg-foreground sm:w-auto"
                >
                  Explorar Demonstração
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-sidebar-border bg-sidebar-bg px-5 py-10 text-sidebar-bg-foreground lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <KortzoBrand tone="dark" size="md" subtitle="Gestão de Barbearia" />
          <div className="flex flex-wrap items-center gap-6 text-xs font-semibold uppercase tracking-wider text-sidebar-bg-foreground/60">
            <Link to="/entrar" search={{ tab: "signup" }} className="hover:text-brand">
              Começar Agora
            </Link>
            <Link to="/demo/dashboard" className="hover:text-sidebar-bg-foreground">
              Demonstração
            </Link>
            <Link to="/entrar" className="hover:text-sidebar-bg-foreground">
              Entrar
            </Link>
            <Link to="/termos" className="hover:text-sidebar-bg-foreground">
              Termos
            </Link>
            <Link to="/privacidade" className="hover:text-sidebar-bg-foreground">
              Privacidade
            </Link>
            <span>© {new Date().getFullYear()} KORTZO</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
