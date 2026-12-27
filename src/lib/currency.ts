export type CompanyCurrency = "BRL" | "EUR";

export function resolveCurrency(value: unknown): CompanyCurrency {
  return value === "EUR" ? "EUR" : "BRL";
}

export function formatMoney(value: number | null | undefined, currency: CompanyCurrency) {
  return new Intl.NumberFormat(currency === "EUR" ? "pt-PT" : "pt-BR", {
    style: "currency",
    currency,
  }).format(Number(value ?? 0));
}

export function currencySymbol(currency: CompanyCurrency) {
  return currency === "EUR" ? "€" : "R$";
}