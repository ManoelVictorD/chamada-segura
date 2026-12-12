import { describe, expect, it } from 'vitest';
import { estadoDemo } from '../demo';
import {
  alunoSchema, dataIsoSchema, estadoSchema, importarAlunosCsv, matriculaSchema, nomeSchema,
} from '../validate';

describe('nomeSchema / matriculaSchema', () => {
  it('aceita nome acentuado', () => {
    expect(nomeSchema.safeParse('João Pedro Alves').success).toBe(true);
  });
  it('recusa nome com dígitos ou script', () => {
    expect(nomeSchema.safeParse('Ana123').success).toBe(false);
    expect(nomeSchema.safeParse('<script>alert(1)</script>').success).toBe(false);
  });
  it('recusa nome curto demais e longo demais', () => {
    expect(nomeSchema.safeParse('A').success).toBe(false);
    expect(nomeSchema.safeParse('A'.repeat(121)).success).toBe(false);
  });
  it('matrícula normaliza para maiúsculas', () => {
    const r = matriculaSchema.safeParse('2026-6a01');
    expect(r.success && r.data).toBe('2026-6A01');
  });
  it('matrícula recusa espaços e símbolos', () => {
    expect(matriculaSchema.safeParse('2026 6A01').success).toBe(false);
    expect(matriculaSchema.safeParse('2026/6A01').success).toBe(false);
  });
});

describe('dataIsoSchema', () => {
  it('aceita data real', () => expect(dataIsoSchema.safeParse('2026-12-12').success).toBe(true));
  it('recusa 30 de fevereiro', () => expect(dataIsoSchema.safeParse('2026-02-30').success).toBe(false));
  it('recusa formato brasileiro', () => expect(dataIsoSchema.safeParse('12/12/2026').success).toBe(false));
});

describe('alunoSchema / estadoSchema', () => {
  it('aluno válido passa', () => {
    expect(alunoSchema.safeParse({ nome: 'Ana Souza', matricula: '2026-1', turmaId: 't1' }).success).toBe(true);
  });
  it('estado de demonstração é válido no schema do disco/IPC', () => {
    expect(estadoSchema.safeParse(estadoDemo(new Date('2026-12-12T12:00:00'))).success).toBe(true);
  });
  it('estado adulterado (hash inválido) é recusado', () => {
    const estado = estadoDemo(new Date('2026-12-12T12:00:00'));
    estado.auditoria[0].hash = 'nao-e-hash';
    expect(estadoSchema.safeParse(estado).success).toBe(false);
  });
  it('estado com segredo curto é recusado', () => {
    const estado = estadoDemo(new Date('2026-12-12T12:00:00'));
    estado.segredoCartao = 'curto';
    expect(estadoSchema.safeParse(estado).success).toBe(false);
  });
});

describe('importarAlunosCsv', () => {
  it('importa com cabeçalho e separador ;', () => {
    const r = importarAlunosCsv('nome;matricula\nAna Souza;2026-01\nBeto Lima;2026-02\n');
    expect(r.validos).toHaveLength(2);
    expect(r.erros).toHaveLength(0);
  });
  it('aceita vírgula como separador', () => {
    expect(importarAlunosCsv('Ana Souza,2026-01').validos).toHaveLength(1);
  });
  it('linha ruim vira erro reportado, as boas entram', () => {
    const r = importarAlunosCsv('Ana Souza;2026-01\nlinha-sem-separador\nBeto Lima;2026-02');
    expect(r.validos).toHaveLength(2);
    expect(r.erros).toHaveLength(1);
    expect(r.erros[0].linha).toBe(2);
  });
  it('matrícula duplicada no arquivo é recusada', () => {
    const r = importarAlunosCsv('Ana Souza;2026-01\nOutra Ana;2026-01');
    expect(r.validos).toHaveLength(1);
    expect(r.erros[0].motivo).toContain('duplicada');
  });
  it('nome inválido é recusado com motivo', () => {
    const r = importarAlunosCsv('<b>Ana</b>;2026-01');
    expect(r.validos).toHaveLength(0);
    expect(r.erros).toHaveLength(1);
  });
  it('texto vazio importa zero sem erro', () => {
    expect(importarAlunosCsv('')).toEqual({ validos: [], erros: [] });
  });
  it('respeita o limite de linhas', () => {
    const csv = Array.from({ length: 10 }, (_, i) => `Aluno Teste;2026-${i}`).join('\n');
    const r = importarAlunosCsv(csv, 3);
    expect(r.validos).toHaveLength(3);
    expect(r.erros.length).toBeGreaterThan(0);
  });
});
