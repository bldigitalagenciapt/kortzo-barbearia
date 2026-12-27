// Helpers server-only para validação e normalização do signup com trial (Brasil e Portugal)
export function onlyDigits(s: string): string {
  return (s ?? "").replace(/\D/g, "");
}

export function normalizePhone(raw: string): string {
  const d = onlyDigits(raw);
  // Aceita telefone de Portugal (9 dígitos ou 351 + 9) e Brasil (10–11 dígitos ou 55 + 10–11)
  if (d.length < 9 || d.length > 13) return "";
  return d;
}

export function isValidCPF(raw: string): boolean {
  const cpf = onlyDigits(raw);
  if (cpf.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(cpf)) return false;
  const calc = (slice: number) => {
    let sum = 0;
    for (let i = 0; i < slice; i++) sum += parseInt(cpf[i], 10) * (slice + 1 - i);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return calc(9) === parseInt(cpf[9], 10) && calc(10) === parseInt(cpf[10], 10);
}

export function isValidNIF(raw: string): boolean {
  const nif = onlyDigits(raw);
  if (nif.length !== 9) return false;
  if (!/^[12356789]/.test(nif)) return false;
  let sum = 0;
  for (let i = 0; i < 8; i++) {
    sum += parseInt(nif[i], 10) * (9 - i);
  }
  const rem = sum % 11;
  const check = rem < 2 ? 0 : 11 - rem;
  return check === parseInt(nif[8], 10);
}

export function isValidTaxId(raw: string): boolean {
  return isValidCPF(raw) || isValidNIF(raw);
}
