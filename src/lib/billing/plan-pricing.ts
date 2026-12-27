export type BillingCurrency = "BRL" | "EUR";
export type BillingInterval = "month" | "year";

export type PlanPriceMap = {
  stripe_brl_month?: string;
  stripe_brl_year?: string;
  stripe_eur_month?: string;
  stripe_eur_year?: string;
  preco_brl_year_cents?: number;
  preco_eur_month_cents?: number;
  preco_eur_year_cents?: number;
};

export function detectDefaultBillingCurrency(companyCurrency?: string | null): BillingCurrency {
  if (companyCurrency === "EUR" || companyCurrency === "BRL") return companyCurrency;
  if (typeof Intl !== "undefined") {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
      if (tz.startsWith("Europe/") || tz === "Atlantic/Azores" || tz === "Atlantic/Madeira") {
        return "EUR";
      }
    } catch {}
  }
  return "BRL";
}

export function readPlanPriceMap(raw: unknown): PlanPriceMap {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return raw as PlanPriceMap;
}

export function resolvePlanPriceCents(
  plan: { preco_cents: number; provider_price_ids?: unknown },
  currency: BillingCurrency,
  interval: BillingInterval,
): number | null {
  const map = readPlanPriceMap(plan.provider_price_ids);
  if (currency === "BRL" && interval === "month") {
    return plan.preco_cents ?? 0;
  }
  if (currency === "BRL" && interval === "year") {
    if (typeof map.preco_brl_year_cents === "number" && map.preco_brl_year_cents > 0) {
      return map.preco_brl_year_cents;
    }
    return null;
  }
  if (currency === "EUR" && interval === "month") {
    if (typeof map.preco_eur_month_cents === "number" && map.preco_eur_month_cents > 0) {
      return map.preco_eur_month_cents;
    }
    return null;
  }
  if (currency === "EUR" && interval === "year") {
    if (typeof map.preco_eur_year_cents === "number" && map.preco_eur_year_cents > 0) {
      return map.preco_eur_year_cents;
    }
    return null;
  }
  return null;
}

export function resolvePlanStripePriceId(
  providerPriceIds: unknown,
  currency: BillingCurrency,
  interval: BillingInterval,
): string | null {
  const map = readPlanPriceMap(providerPriceIds);
  const key = `stripe_${currency.toLowerCase()}_${interval}` as keyof Pick<
    PlanPriceMap,
    "stripe_brl_month" | "stripe_brl_year" | "stripe_eur_month" | "stripe_eur_year"
  >;
  const val = map[key];
  return typeof val === "string" && val.trim().startsWith("price_") ? val.trim() : null;
}

export function formatPlanMoney(cents: number, currency: BillingCurrency): string {
  const locale = currency === "EUR" ? "pt-PT" : "pt-BR";
  return (cents / 100).toLocaleString(locale, {
    style: "currency",
    currency,
  });
}
