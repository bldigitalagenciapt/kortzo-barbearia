export const MIN_PASSWORD_LENGTH = 8;

export type PasswordChangeForm = {
  atual: string;
  nova: string;
  confirmar: string;
};

/**
 * Regras de troca de senha feita pelo próprio usuário (painel da barbearia e painel master).
 * Retorna a mensagem de erro em pt-BR, ou null quando a nova senha pode ser gravada.
 */
export function validatePasswordChange({
  atual,
  nova,
  confirmar,
}: PasswordChangeForm): string | null {
  if (!atual.trim()) return "Informe sua senha atual.";
  if (nova.length < MIN_PASSWORD_LENGTH)
    return `A nova senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  if (nova !== confirmar) return "A confirmação não é igual à nova senha.";
  if (nova === atual) return "A nova senha precisa ser diferente da senha atual.";
  return null;
}

/** Traduz erros do backend para uma mensagem que o dono da barbearia entende. */
export function friendlyPasswordError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("leak") || m.includes("pwned") || m.includes("breach"))
    return "Essa senha aparece em vazamentos de dados conhecidos. Escolha uma senha diferente.";
  if (m.includes("current password") || m.includes("invalid login credentials"))
    return 'Sua senha atual não confere. Confira o campo "Senha atual" ou use "Esqueci minha senha".';
  if (
    m.includes("length") ||
    m.includes("short") ||
    m.includes("weak") ||
    m.includes("at least")
  )
    return "Senha muito fraca. Use pelo menos 8 caracteres, misturando letras, números e símbolos.";
  if (m.includes("recent") || m.includes("sign in"))
    return "Sua sessão expirou. Entre novamente e tente outra vez.";
  return message;
}
