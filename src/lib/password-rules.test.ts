import { describe, expect, test } from "bun:test";
import {
  MIN_PASSWORD_LENGTH,
  friendlyPasswordError,
  validatePasswordChange,
} from "./password-rules";

describe("validatePasswordChange", () => {
  test("exige a senha atual", () => {
    expect(
      validatePasswordChange({ atual: "  ", nova: "SenhaForte#2026", confirmar: "SenhaForte#2026" }),
    ).toBe("Informe sua senha atual.");
  });

  test(`rejeita nova senha com menos de ${MIN_PASSWORD_LENGTH} caracteres`, () => {
    expect(
      validatePasswordChange({ atual: "Velha@12345", nova: "abc123", confirmar: "abc123" }),
    ).toBe("A nova senha precisa ter pelo menos 8 caracteres.");
  });

  test("rejeita quando a confirmação é diferente da nova senha", () => {
    expect(
      validatePasswordChange({ atual: "Velha@12345", nova: "Nova@12345", confirmar: "Nova@99999" }),
    ).toBe("A confirmação não é igual à nova senha.");
  });

  test("rejeita repetir a senha atual", () => {
    expect(
      validatePasswordChange({ atual: "Velha@12345", nova: "Velha@12345", confirmar: "Velha@12345" }),
    ).toBe("A nova senha precisa ser diferente da senha atual.");
  });

  test("aceita uma nova senha válida", () => {
    expect(
      validatePasswordChange({
        atual: "Velha@12345",
        nova: "NovaSenha#2026",
        confirmar: "NovaSenha#2026",
      }),
    ).toBeNull();
  });
});

describe("friendlyPasswordError", () => {
  test("traduz senha vazada", () => {
    expect(friendlyPasswordError("Password has appeared in data leaks")).toBe(
      "Essa senha aparece em vazamentos de dados conhecidos. Escolha uma senha diferente.",
    );
  });

  test("traduz senha atual incorreta", () => {
    expect(
      friendlyPasswordError("Current password required when setting new password."),
    ).toBe('Sua senha atual não confere. Confira o campo "Senha atual" ou use "Esqueci minha senha".');
    expect(friendlyPasswordError("Invalid login credentials")).toBe(
      'Sua senha atual não confere. Confira o campo "Senha atual" ou use "Esqueci minha senha".',
    );
  });

  test("traduz senha curta demais", () => {
    expect(friendlyPasswordError("Password should be at least 6 characters.")).toBe(
      "Senha muito fraca. Use pelo menos 8 caracteres, misturando letras, números e símbolos.",
    );
  });

  test("mantém a mensagem quando não conhece o erro", () => {
    expect(friendlyPasswordError("Erro inesperado do servidor")).toBe("Erro inesperado do servidor");
  });
});
