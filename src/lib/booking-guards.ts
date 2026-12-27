export function normalizeBrazilPhone(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith("55")) return digits;
  throw new Error("Informe um telefone brasileiro com DDD válido");
}

export function isExplicitBookingConfirmation(value: string) {
  const text = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[!.?,]+$/g, "")
    .trim();
  return /^(sim|confirmo|confirmado|pode confirmar|sim pode confirmar|sim confirmo|pode agendar|sim pode agendar)$/.test(
    text,
  );
}
