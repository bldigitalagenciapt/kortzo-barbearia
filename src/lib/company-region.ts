import { resolveCurrency } from './currency';
import { formatBrazilianPhoneInput } from './phone';

export function companyRegion(currency: unknown) {
  const portugal = resolveCurrency(currency) === 'EUR';
  return {
    country: portugal ? 'Portugal' : 'Brasil',
    documentLabel: portugal ? 'NIF' : 'CNPJ',
    phonePlaceholder: portugal ? '+351 912 345 678' : '(11) 99999-9999',
    formatPhone(value: string) {
      if (!portugal) return formatBrazilianPhoneInput(value);
      let digits = value.replace(/\D/g, '');
      if (digits.startsWith('00351')) digits = digits.slice(5);
      else if (digits.startsWith('351')) digits = digits.slice(3);
      return digits.slice(0, 9).replace(/(\d{3})(?=\d)/g, '$1 ').trim();
    },
    normalizePhone(value: string) {
      let digits = value.replace(/\D/g, '');
      if (portugal) {
        if (digits.startsWith('00351')) digits = digits.slice(2);
        if (/^[29]\d{8}$/.test(digits)) return `351${digits}`;
        if (/^351[29]\d{8}$/.test(digits)) return digits;
      } else {
        if (/^\d{10,11}$/.test(digits)) return `55${digits}`;
        if (/^55\d{10,11}$/.test(digits)) return digits;
      }
      throw new Error(`Informe um telefone válido para ${portugal ? 'Portugal' : 'o Brasil'}.`);
    },
    validPhone(value: string) {
      try { this.normalizePhone(value); return true; } catch { return false; }
    },
  };
}

export function validCompanyDocument(value: string, currency: unknown) {
  return !value || resolveCurrency(currency) !== "EUR" || /^\d{9}$/.test(value.replace(/\D/g, ""));
}
