import { describe, expect, test } from 'bun:test';
import { companyRegion, validCompanyDocument } from './company-region';
describe('país da barbearia', () => {
 test('Brasil seleciona CNPJ e telefone com DDD e +55', () => {
  const r = companyRegion('BRL');
  expect(r.documentLabel).toBe('CNPJ');
  expect(r.formatPhone('11912345678')).toBe('(11) 91234-5678');
  expect(r.normalizePhone('11912345678')).toBe('5511912345678');
 });
 test('Portugal seleciona NIF e telefone com nove dígitos e +351', () => {
  const r = companyRegion('EUR');
  expect(r.documentLabel).toBe('NIF');
  expect(r.formatPhone('+351912345678')).toBe('912 345 678');
  expect(r.normalizePhone('912 345 678')).toBe('351912345678');
  expect(r.normalizePhone('+351 912 345 678')).toBe('351912345678');
  expect(r.normalizePhone('00351912345678')).toBe('351912345678');
 });
 test('não aceita telefone incompleto ou brasileiro para Portugal', () => {
  expect(companyRegion('EUR').validPhone('11912345678')).toBe(false);
  expect(companyRegion('EUR').validPhone('91234')).toBe(false);
  expect(companyRegion('BRL').validPhone('912345678')).toBe(false);
 });
});

test("NIF opcional aceita nove dígitos e rejeita tamanho inválido", () => {
 expect(validCompanyDocument("123456789", "EUR")).toBe(true);
 expect(validCompanyDocument("123", "EUR")).toBe(false);
 expect(validCompanyDocument("", "EUR")).toBe(true);
});
