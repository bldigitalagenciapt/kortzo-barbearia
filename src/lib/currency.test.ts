import { describe, expect, test } from "bun:test";
import { currencySymbol, formatMoney, resolveCurrency } from "./currency";

describe("moeda por barbearia", () => {
  test("Real é o padrão para empresas existentes", () => {
    expect(resolveCurrency(undefined)).toBe("BRL");
    expect(resolveCurrency("BRL")).toBe("BRL");
  });
  test("permite Euro, sem aceitar uma terceira moeda", () => {
    expect(resolveCurrency("EUR")).toBe("EUR");
    expect(resolveCurrency("USD")).toBe("BRL");
  });
  test("Real mantém o valor e usa o símbolo brasileiro", () => {
    expect(formatMoney(97, "BRL")).toBe("R$\u00a097,00");
    expect(currencySymbol("BRL")).toBe("R$");
  });
  test("Euro mantém o valor, sem conversão cambial", () => {
    expect(formatMoney(97, "EUR")).toBe("97,00\u00a0€");
    expect(currencySymbol("EUR")).toBe("€");
  });
});