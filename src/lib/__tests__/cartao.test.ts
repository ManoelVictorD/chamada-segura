import { describe, expect, it } from 'vitest';
import {
  barrasDoCodigo, codigoCartao, codigoConfere, codigoDoDia,
  digitoVerificador, formatoValido, gerarSegredo, normalizarCodigo,
} from '../cartao';

const SEGREDO = 'a'.repeat(64);

describe('codigoCartao', () => {
  it('formato CS-XXXXXXXXXX-C (50 bits)', () => {
    expect(codigoCartao('2026-6A01', SEGREDO)).toMatch(/^CS-[0-9A-HJKMNP-TV-Z]{10}-[0-9A-HJKMNP-TV-Z]$/);
  });
  it('determinístico para mesma matrícula e segredo', () => {
    expect(codigoCartao('2026-6A01', SEGREDO)).toBe(codigoCartao('2026-6A01', SEGREDO));
  });
  it('matrícula diferente gera código diferente', () => {
    expect(codigoCartao('2026-6A01', SEGREDO)).not.toBe(codigoCartao('2026-6A02', SEGREDO));
  });
  it('segredo de outra escola gera código diferente (cartão não transfere)', () => {
    expect(codigoCartao('2026-6A01', SEGREDO)).not.toBe(codigoCartao('2026-6A01', 'b'.repeat(64)));
  });
  it('matrícula é normalizada (caixa e espaços)', () => {
    expect(codigoCartao(' 2026-6a01 ', SEGREDO)).toBe(codigoCartao('2026-6A01', SEGREDO));
  });
  it('não vaza a matrícula no código', () => {
    expect(codigoCartao('2026-6A01', SEGREDO)).not.toContain('2026');
  });
});

describe('formatoValido / digitoVerificador', () => {
  it('código gerado é válido', () => {
    expect(formatoValido(codigoCartao('2026-6A01', SEGREDO))).toBe(true);
  });
  it('dígito verificador errado é recusado', () => {
    const codigo = codigoCartao('2026-6A01', SEGREDO);
    const trocado = codigo.slice(0, -1) + (codigo.endsWith('0') ? '1' : '0');
    expect(formatoValido(trocado)).toBe(false);
  });
  it('lixo é recusado sem exceção', () => {
    for (const lixo of ['', 'oi', 'CS-123', 'XX-ABC123-D', 'CS-ABC123', 'CS-ABC1234567-DD']) {
      expect(formatoValido(lixo)).toBe(false);
    }
  });
  it('letras ambíguas I/L/O/U fora do alfabeto', () => {
    expect(formatoValido('CS-ABCIOU1234-X')).toBe(false);
  });
  it('dígito verificador é estável', () => {
    expect(digitoVerificador('ABC123')).toBe(digitoVerificador('ABC123'));
  });
});

describe('codigoConfere', () => {
  it('código certo confere', () => {
    expect(codigoConfere(codigoCartao('2026-6A01', SEGREDO), '2026-6A01', SEGREDO)).toBe(true);
  });
  it('código de outro aluno não confere', () => {
    expect(codigoConfere(codigoCartao('2026-6A02', SEGREDO), '2026-6A01', SEGREDO)).toBe(false);
  });
  it('código de outra escola não confere', () => {
    expect(codigoConfere(codigoCartao('2026-6A01', 'b'.repeat(64)), '2026-6A01', SEGREDO)).toBe(false);
  });
  it('minúsculas e espaços são aceitos na leitura', () => {
    const codigo = codigoCartao('2026-6A01', SEGREDO);
    expect(codigoConfere(` ${codigo.toLowerCase()} `, '2026-6A01', SEGREDO)).toBe(true);
  });
});

describe('codigoDoDia', () => {
  it('muda a cada dia (foto de ontem não serve hoje)', () => {
    expect(codigoDoDia('2026-6A01', SEGREDO, '2026-12-11'))
      .not.toBe(codigoDoDia('2026-6A01', SEGREDO, '2026-12-12'));
  });
  it('é diferente do código permanente do cartão', () => {
    expect(codigoDoDia('2026-6A01', SEGREDO, '2026-12-12'))
      .not.toBe(codigoCartao('2026-6A01', SEGREDO));
  });
  it('formato válido', () => {
    expect(formatoValido(codigoDoDia('2026-6A01', SEGREDO, '2026-12-12'))).toBe(true);
  });
});

describe('gerarSegredo / barras / normalizar', () => {
  it('segredo tem 64 hex e não repete', () => {
    const a = gerarSegredo();
    const b = gerarSegredo();
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).not.toBe(b);
  });
  it('barras determinísticas com larguras 1–4', () => {
    const codigo = codigoCartao('2026-6A01', SEGREDO);
    expect(barrasDoCodigo(codigo)).toEqual(barrasDoCodigo(codigo));
    expect(barrasDoCodigo(codigo).every((l) => l >= 1 && l <= 4)).toBe(true);
    expect(barrasDoCodigo(codigo)).toHaveLength(42);
  });
  it('normalizarCodigo tira espaços e sobe caixa', () => {
    expect(normalizarCodigo(' cs-abc123-x ')).toBe('CS-ABC123-X');
  });
});
