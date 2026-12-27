import type { BillingCurrency } from "./plan-pricing";

const EUROPEAN_COUNTRIES = new Set([
  "PT", "ES", "FR", "DE", "IT", "NL", "BE", "AT", "IE", "LU",
  "FI", "GR", "SK", "SI", "EE", "LV", "LT", "CY", "MT", "HR",
  "GB", "CH", "NO", "SE", "DK", "PL", "CZ", "RO", "HU", "BG",
]);

export function resolveCountryFromRequest(request: Request | undefined | null): string | null {
  if (!request?.headers) return null;
  const raw =
    request.headers.get("x-vercel-ip-country") ||
    request.headers.get("cf-ipcountry") ||
    "";
  const code = raw.trim().toUpperCase();
  return code.length === 2 ? code : null;
}

export function resolveCurrencyFromRequest(
  request: Request | undefined | null,
  companyCurrency?: string | null,
): { currency: BillingCurrency; country: string | null } {
  const country = resolveCountryFromRequest(request);

  if (country === "BR") {
    // Se a barbearia já opera explicitamente em EUR (Portugal), respeita EUR
    if (companyCurrency === "EUR") return { currency: "EUR", country };
    return { currency: "BRL", country };
  }

  if (country && EUROPEAN_COUNTRIES.has(country)) {
    return { currency: "EUR", country };
  }

  if (companyCurrency === "EUR" || companyCurrency === "BRL") {
    return { currency: companyCurrency, country };
  }

  return { currency: "BRL", country };
}
