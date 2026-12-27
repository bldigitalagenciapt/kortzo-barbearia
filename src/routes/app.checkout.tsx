import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useCurrentCompany } from "@/hooks/use-current-company";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CreditCard, ExternalLink, Loader2, Star, Check, Settings2 } from "lucide-react";
import { toast } from "sonner";
import {
  detectDefaultBillingCurrency,
  formatPlanMoney,
  resolvePlanPriceCents,
  resolvePlanStripePriceId,
  type BillingCurrency,
  type BillingInterval,
} from "@/lib/billing/plan-pricing";
import { createStripeCheckoutSession, createStripePortalSession } from "@/lib/stripe.functions";

export const Route = createFileRoute("/app/checkout")({ component: CheckoutPage });

type Plan = {
  id: string;
  slug: string;
  nome: string;
  descricao: string | null;
  preco_cents: number;
  intervalo: string;
  features: string[];
  destaque: boolean | null;
  ordem: number | null;
  checkout_url: string | null;
  provider_price_ids?: unknown;
};

function CheckoutPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user } = useAuth();
  const { data: company } = useCurrentCompany();
  const startStripeCheckout = useServerFn(createStripeCheckoutSession);
  const openStripePortalFn = useServerFn(createStripePortalSession);

  const [currency, setCurrency] = useState<BillingCurrency>("BRL");
  const [billingCycle, setBillingCycle] = useState<BillingInterval>("month");
  const [loadingPlanId, setLoadingPlanId] = useState<string | null>(null);
  const [loadingPortal, setLoadingPortal] = useState(false);

  useEffect(() => {
    setCurrency(detectDefaultBillingCurrency(company?.currency));
  }, [company?.currency]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("stripe") === "success") {
      toast.success("Pagamento recebido! Estamos confirmando sua assinatura...");
    } else if (params.get("stripe") === "cancel") {
      toast.info("Checkout cancelado. Você pode escolher um plano quando quiser.");
    }
  }, []);

  const { data: plans = [] } = useQuery({
    queryKey: ["plans-active"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("plan" as any)
        .select("*")
        .eq("ativo", true)
        .order("ordem", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as Plan[];
    },
  });

  const { data: subscription } = useQuery({
    queryKey: ["company-subscription", company?.id],
    enabled: !!company?.id,
    queryFn: async () => {
      const { data } = await supabase
        .from("subscription")
        .select("provider, status, external_customer_id, current_period_end, cancel_at_period_end")
        .eq("company_id", company!.id)
        .maybeSingle();
      return data;
    },
  });

  // Polling: a cada 5s, ver se virou ativo
  useEffect(() => {
    if (!company?.id) return;
    const t = setInterval(async () => {
      const { data } = await supabase
        .from("company")
        .select("status_cobranca")
        .eq("id", company.id)
        .maybeSingle();
      if (data?.status_cobranca === "ativo" && company.status_cobranca !== "ativo") {
        toast.success("Assinatura confirmada! Bem-vindo de volta.");
        qc.invalidateQueries({ queryKey: ["current-company"] });
        navigate({ to: "/app/dashboard" });
      }
    }, 5000);
    return () => clearInterval(t);
  }, [company?.id, company?.status_cobranca, navigate, qc]);

  const handleSubscribe = async (p: Plan) => {
    const stripePriceId = resolvePlanStripePriceId(p.provider_price_ids, currency, billingCycle);
    if (stripePriceId && company?.id) {
      setLoadingPlanId(p.id);
      try {
        const res = await startStripeCheckout({
          data: {
            planId: p.id,
            companyId: company.id,
            currency,
            interval: billingCycle,
          },
        });
        window.location.assign(res.url);
      } catch (err: any) {
        toast.error(err?.message || "Não foi possível abrir o checkout da Stripe.");
      } finally {
        setLoadingPlanId(null);
      }
      return;
    }

    if (!p.checkout_url) {
      toast.error("Este plano ainda não tem preço Stripe ou link de checkout configurado.");
      return;
    }
    const url = new URL(p.checkout_url);
    if (user?.email) url.searchParams.set("email", user.email);
    if (company?.id) url.searchParams.set("ref", company.id);
    window.open(url.toString(), "_blank", "noopener");
    toast.info(
      "Após concluir o pagamento, aguarde alguns segundos — sua conta será liberada automaticamente.",
    );
  };

  const handleOpenPortal = async () => {
    if (!company?.id) return;
    setLoadingPortal(true);
    try {
      const res = await openStripePortalFn({ data: { companyId: company.id } });
      window.location.assign(res.url);
    } catch (err: any) {
      toast.error(err?.message || "Não foi possível abrir o portal de assinatura.");
    } finally {
      setLoadingPortal(false);
    }
  };

  const hasStripePortal =
    subscription?.provider === "stripe" &&
    Boolean(subscription?.external_customer_id?.startsWith("cus_"));

  const hasEur = plans.some(
    (p) =>
      resolvePlanPriceCents(p, "EUR", "month") !== null ||
      resolvePlanStripePriceId(p.provider_price_ids, "EUR", "month") !== null,
  );
  const hasYearly = plans.some(
    (p) =>
      resolvePlanPriceCents(p, currency, "year") !== null ||
      resolvePlanStripePriceId(p.provider_price_ids, currency, "year") !== null,
  );

  const status = company?.status_cobranca;
  const headerMsg = useMemo(() => {
    if (status === "suspenso") return "Sua conta está suspensa. Escolha um plano para reativar.";
    if (status === "cancelado") return "Sua conta foi cancelada. Reative escolhendo um plano.";
    if (status === "inadimplente")
      return "Pagamento em atraso. Regularize escolhendo um plano abaixo.";
    if (status === "trial") return "Escolha um plano para continuar sem interrupções.";
    return "Gerencie ou escolha o plano ideal para sua barbearia.";
  }, [status]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageHeader title="Assinar" description={headerMsg} />
        {hasStripePortal && (
          <Button variant="outline" onClick={handleOpenPortal} disabled={loadingPortal}>
            {loadingPortal ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Settings2 className="w-4 h-4 mr-2" />
            )}
            Gerenciar assinatura e faturas
          </Button>
        )}
      </div>

      {(hasEur || hasYearly) && (
        <div className="flex flex-wrap items-center gap-3">
          {hasEur && (
            <div className="inline-flex rounded-lg border bg-card p-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => setCurrency("BRL")}
                className={`rounded-md px-3 py-1.5 transition ${
                  currency === "BRL"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Brasil (R$)
              </button>
              <button
                type="button"
                onClick={() => setCurrency("EUR")}
                className={`rounded-md px-3 py-1.5 transition ${
                  currency === "EUR"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Portugal (€)
              </button>
            </div>
          )}

          {hasYearly && (
            <div className="inline-flex rounded-lg border bg-card p-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => setBillingCycle("month")}
                className={`rounded-md px-3 py-1.5 transition ${
                  billingCycle === "month"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Mensal
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle("year")}
                className={`rounded-md px-3 py-1.5 transition ${
                  billingCycle === "year"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Anual
              </button>
            </div>
          )}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {plans.map((p) => {
          const effectiveCents =
            resolvePlanPriceCents(p, currency, billingCycle) ??
            resolvePlanPriceCents(p, currency, "month") ??
            p.preco_cents;
          const stripePriceId = resolvePlanStripePriceId(
            p.provider_price_ids,
            currency,
            billingCycle,
          );
          const canBuy = Boolean(stripePriceId || p.checkout_url);
          const isYear =
            billingCycle === "year" && resolvePlanPriceCents(p, currency, "year") !== null;

          return (
            <Card
              key={p.id}
              className={`relative flex flex-col ${p.destaque ? "ring-2 ring-amber-400 shadow-lg" : ""}`}
            >
              {p.destaque && (
                <Badge className="absolute -top-2 right-4 bg-amber-500">
                  <Star className="w-3 h-3 mr-1 fill-white" /> Mais escolhido
                </Badge>
              )}
              <CardHeader>
                <CardTitle>{p.nome}</CardTitle>
                {p.descricao && <p className="text-sm text-muted-foreground">{p.descricao}</p>}
              </CardHeader>
              <CardContent className="flex-1 flex flex-col gap-4">
                <div>
                  <span className="text-3xl font-semibold">
                    {formatPlanMoney(effectiveCents, currency)}
                  </span>
                  <span className="text-xs text-muted-foreground ml-1">
                    / {isYear ? "ano" : "mês"}
                  </span>
                </div>
                {p.features && p.features.length > 0 && (
                  <ul className="space-y-1.5 text-sm flex-1">
                    {p.features.map((f, i) => (
                      <li key={i} className="flex gap-2">
                        <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <Button
                  onClick={() => handleSubscribe(p)}
                  disabled={!canBuy || loadingPlanId === p.id}
                  className="w-full bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
                >
                  {loadingPlanId === p.id ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : stripePriceId ? (
                    <CreditCard className="w-4 h-4 mr-2" />
                  ) : (
                    <ExternalLink className="w-4 h-4 mr-2" />
                  )}
                  {canBuy ? "Assinar agora" : "Indisponível"}
                </Button>
              </CardContent>
            </Card>
          );
        })}
        {plans.length === 0 && (
          <p className="text-sm text-muted-foreground col-span-full text-center py-8">
            Nenhum plano disponível no momento.
          </p>
        )}
      </div>
    </div>
  );
}
