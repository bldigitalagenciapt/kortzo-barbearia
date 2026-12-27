import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, Check, ChevronRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import {
  detectDefaultBillingCurrency,
  formatPlanMoney,
  resolvePlanPriceCents,
  type BillingCurrency,
  type BillingInterval,
} from "@/lib/billing/plan-pricing";

export type LandingPlanRow = {
  slug: string;
  nome: string;
  preco_cents: number;
  trial_days: number;
  destaque: boolean;
  descricao: string | null;
  features: unknown;
  ordem: number;
  provider_price_ids?: unknown;
};

const FALLBACK_PLANS: LandingPlanRow[] = [
  {
    slug: "essencial",
    nome: "Plano Essencial",
    preco_cents: 9700,
    trial_days: 14,
    destaque: false,
    descricao:
      "Tudo o que você precisa para organizar a agenda, os clientes e acompanhar os resultados da barbearia.",
    features: ["Agenda Online", "Gestão de Clientes", "Relatórios Básicos"],
    ordem: 1,
    provider_price_ids: {
      preco_brl_year_cents: 97000,
      preco_eur_month_cents: 1990,
      preco_eur_year_cents: 19900,
    },
  },
  {
    slug: "pro-ia",
    nome: "Plano Pro + IA",
    preco_cents: 14700,
    trial_days: 14,
    destaque: true,
    descricao:
      "Agenda cheia no piloto automático com lembretes no WhatsApp e atendente com inteligência artificial 24h.",
    features: ["Tudo do Essencial", "Lembretes de WhatsApp", "Atendente com IA"],
    ordem: 2,
    provider_price_ids: {
      preco_brl_year_cents: 147000,
      preco_eur_month_cents: 2990,
      preco_eur_year_cents: 29900,
    },
  },
];

const PLAN_AUDIENCE: Record<string, string> = {
  essencial: "Para organizar sua operação",
  "pro-ia": "Mais escolhido · Automação + IA",
};

const FAQ_ITEMS = [
  {
    question: "Como funciona o Atendente com IA no WhatsApp?",
    answer:
      "No Plano Pro + IA, o número da sua barbearia responde clientes automaticamente 24 horas por dia, tira dúvidas sobre serviços e valores e marca horários direto na agenda.",
  },
  {
    question: "O cliente precisa baixar algum aplicativo para agendar?",
    answer:
      "Não. Você recebe um link exclusivo da barbearia e o cliente escolhe serviço, barbeiro, dia e horário em segundos pelo navegador.",
  },
  {
    question: "Posso começar no Plano Essencial e migrar para o Pro + IA depois?",
    answer:
      "Sim. Você pode evoluir de plano quando quiser sem perder seu histórico de clientes, agenda ou relatórios.",
  },
  {
    question: "Os lembretes de WhatsApp ajudam mesmo a reduzir faltas?",
    answer:
      "Sim. As confirmações e lembretes automáticos antes do horário lembram o cliente no momento certo e diminuem drasticamente os horários perdidos na cadeira.",
  },
];

function formatBrl(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function extractFeatures(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (typeof item === "string") return item;
      if (item && typeof item === "object") {
        const record = item as { label?: string; name?: string };
        return record.label ?? record.name ?? "";
      }
      return "";
    })
    .filter(Boolean);
}

export function LandingPlansSection() {
  const [plans, setPlans] = useState<LandingPlanRow[]>(FALLBACK_PLANS);
  const [currency, setCurrency] = useState<BillingCurrency>("BRL");
  const [interval, setInterval] = useState<BillingInterval>("month");

  useEffect(() => {
    setCurrency(detectDefaultBillingCurrency());
    supabase
      .from("plan")
      .select("slug, nome, preco_cents, trial_days, destaque, descricao, features, ordem, provider_price_ids")
      .eq("ativo", true)
      .order("ordem")
      .then(({ data }) => {
        const active = (data as LandingPlanRow[] | null) ?? [];
        if (active.length > 0) setPlans(active);
      });
  }, []);

  const hasYearlyPrices = plans.some((p) => resolvePlanPriceCents(p, currency, "year") !== null);
  const hasEurPrices = plans.some((p) => resolvePlanPriceCents(p, "EUR", "month") !== null);

  const gridClass =
    plans.length === 2 ? "mx-auto mt-12 grid max-w-4xl gap-6 md:grid-cols-2" : "mx-auto mt-12 grid max-w-6xl gap-6 md:grid-cols-3";

  return (
    <>
      <section id="planos" className="scroll-mt-24 bg-surface px-5 py-20 lg:px-8 lg:py-28">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">Planos KORTZO</p>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl">
              Escolha o plano ideal para acelerar sua barbearia.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
              Preços claros, sem fidelidade obrigatória e com tudo pronto para colocar sua agenda
              para rodar ainda hoje.
            </p>

            {(hasEurPrices || hasYearlyPrices) && (
              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                {hasEurPrices && (
                  <div className="inline-flex rounded-xl border border-border bg-card p-1 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setCurrency("BRL")}
                      className={`rounded-lg px-3.5 py-2 transition ${
                        currency === "BRL"
                          ? "bg-brand text-brand-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Brasil (R$)
                    </button>
                    <button
                      type="button"
                      onClick={() => setCurrency("EUR")}
                      className={`rounded-lg px-3.5 py-2 transition ${
                        currency === "EUR"
                          ? "bg-brand text-brand-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Portugal (€)
                    </button>
                  </div>
                )}

                {hasYearlyPrices && (
                  <div className="inline-flex rounded-xl border border-border bg-card p-1 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setInterval("month")}
                      className={`rounded-lg px-3.5 py-2 transition ${
                        interval === "month"
                          ? "bg-sidebar-bg text-sidebar-bg-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Mensal
                    </button>
                    <button
                      type="button"
                      onClick={() => setInterval("year")}
                      className={`rounded-lg px-3.5 py-2 transition ${
                        interval === "year"
                          ? "bg-sidebar-bg text-sidebar-bg-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Anual
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className={gridClass}>
            {plans.map((plan) => {
              const highlighted = Boolean(plan.destaque);
              const features = extractFeatures(plan.features);
              const audience = PLAN_AUDIENCE[plan.slug] ?? "Para sua barbearia";

              return (
                <div
                  key={plan.slug}
                  className={`relative flex flex-col rounded-2xl border p-7 transition sm:p-8 ${
                    highlighted
                      ? "border-brand bg-sidebar-bg text-sidebar-bg-foreground shadow-[var(--shadow-elegant)] ring-1 ring-brand/60"
                      : "border-border bg-card text-card-foreground shadow-[var(--shadow-soft)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p
                      className={`text-xs font-bold uppercase tracking-[0.14em] ${
                        highlighted ? "text-brand" : "text-muted-foreground"
                      }`}
                    >
                      {audience}
                    </p>
                    {highlighted && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-brand px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-brand-foreground">
                        <Sparkles className="h-3 w-3" /> Recomendado
                      </span>
                    )}
                  </div>

                  <h3 className="mt-4 text-2xl font-extrabold tracking-tight">{plan.nome}</h3>
                  <p
                    className={`mt-2 min-h-12 text-sm leading-relaxed ${
                      highlighted ? "text-sidebar-bg-foreground/75" : "text-muted-foreground"
                    }`}
                  >
                    {plan.descricao ?? "Gestão profissional para sua barbearia crescer com controle."}
                  </p>

                  <div className="mt-7 flex items-baseline gap-1.5 tabular-nums">
                    <span className="text-4xl font-extrabold tracking-tight sm:text-5xl">
                      {formatPlanMoney(
                        resolvePlanPriceCents(plan, currency, interval) ??
                          resolvePlanPriceCents(plan, currency, "month") ??
                          plan.preco_cents ??
                          0,
                        currency,
                      )}
                    </span>
                    <span
                      className={`text-sm font-medium ${
                        highlighted ? "text-sidebar-bg-foreground/65" : "text-muted-foreground"
                      }`}
                    >
                      {interval === "year" && resolvePlanPriceCents(plan, currency, "year") !== null
                        ? "/ano"
                        : "/mês"}
                    </span>
                  </div>

                  {plan.trial_days > 0 && (
                    <p
                      className={`mt-2 text-xs font-semibold ${
                        highlighted ? "text-brand-bronze" : "text-brand"
                      }`}
                    >
                      {plan.trial_days} dias grátis para testar · sem cartão de crédito
                    </p>
                  )}

                  <div
                    className={`my-6 h-px ${
                      highlighted ? "bg-sidebar-border" : "bg-border"
                    }`}
                  />

                  <p
                    className={`text-xs font-bold uppercase tracking-[0.14em] ${
                      highlighted ? "text-sidebar-bg-foreground/60" : "text-muted-foreground"
                    }`}
                  >
                    Recursos incluídos
                  </p>
                  <ul className="mt-4 flex-1 space-y-3">
                    {features.map((feature) => (
                      <li key={feature} className="flex items-start gap-3 text-sm font-medium">
                        <span
                          className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${
                            highlighted ? "bg-brand/20 text-brand" : "bg-brand-light text-brand"
                          }`}
                        >
                          <Check className="h-3 w-3" />
                        </span>
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>

                  <Link to="/entrar" search={{ tab: "signup" }} className="mt-8 block">
                    <Button
                      size="lg"
                      className={`h-12 w-full rounded-lg font-bold ${
                        highlighted
                          ? "bg-brand text-brand-foreground hover:bg-brand-hover"
                          : "bg-sidebar-bg text-sidebar-bg-foreground hover:bg-sidebar-bg/90"
                      }`}
                    >
                      Começar Agora <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="bg-background px-5 py-20 lg:px-8 lg:py-24">
        <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[0.75fr_1.25fr]">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">
              Dúvidas frequentes
            </p>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              Tudo claro antes de começar.
            </h2>
            <p className="mt-4 text-sm leading-7 text-muted-foreground">
              Configure sua barbearia em poucos minutos e comece a receber agendamentos ainda hoje.
            </p>
          </div>
          <div className="divide-y divide-border border-y border-border">
            {FAQ_ITEMS.map((item, idx) => (
              <details key={item.question} className="group py-5" open={idx === 0}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-bold text-foreground">
                  <span>{item.question}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition group-open:rotate-90 group-open:text-brand" />
                </summary>
                <p className="mt-3 max-w-2xl text-sm leading-7 text-muted-foreground">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}