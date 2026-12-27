import { useCurrentCompany } from "./use-current-company";
import { currencySymbol, formatMoney, resolveCurrency } from "@/lib/currency";

export function useCurrency() {
  const { data: company } = useCurrentCompany();
  const currency = resolveCurrency((company as { currency?: string } | null | undefined)?.currency);
  return {
    currency,
    symbol: currencySymbol(currency),
    formatMoney: (value: number | null | undefined) => formatMoney(value, currency),
  };
}