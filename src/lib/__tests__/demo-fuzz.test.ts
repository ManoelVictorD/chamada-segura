import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { verificarTrilha } from '../auditoria';
import { codigoCartao, codigoConfere, formatoValido } from '../cartao';
import { estadoDemo, estadoVazio } from '../demo';
import { dataBr, hojeIso, percentualBr } from '../format';
import { registrarChamada, resumirAluno } from '../frequencia';
import type { Registro, StatusChamada } from '../types';
import { importarAlunosCsv } from '../validate';

describe('estadoDemo', () => {
  const demo = estadoDemo(new Date('2026-12-12T12:00:00'));
  it('tem 2 turmas e 20 alunos fictícios', () => {
    expect(demo.turmas).toHaveLength(2);
    expect(demo.alunos).toHaveLength(20);
  });
  it('histórico de 20 dias letivos por aluno', () => {
    expect(demo.registros).toHaveLength(400);
  });
  it('trilha de auditoria da demo é íntegra', () => {
    expect(verificarTrilha(demo.auditoria).integra).toBe(true);
  });
  it('um aluno em risco de evasão para demonstrar o alerta', () => {
    const emRisco = demo.alunos.filter((a) => resumirAluno(a.id, demo.registros).riscoEvasao);
    expect(emRisco).toHaveLength(1);
  });
  it('nenhum registro cai em fim de semana', () => {
    for (const r of demo.registros) {
      const dow = new Date(`${r.data}T12:00:00Z`).getUTCDay();
      expect(dow).not.toBe(0);
      expect(dow).not.toBe(6);
    }
  });
  it('estadoVazio começa limpo com segredo gerado', () => {
    const vazio = estadoVazio();
    expect(vazio.alunos).toHaveLength(0);
    expect(vazio.segredoCartao).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('format', () => {
  it('dataBr converte ISO para pt-BR', () => expect(dataBr('2026-12-12')).toBe('12/12/2026'));
  it('dataBr tolera entrada estranha', () => expect(dataBr('x')).toBe('x'));
  it('percentualBr usa vírgula', () => expect(percentualBr(92.5)).toBe('92,5%'));
  it('hojeIso formata com zeros', () => {
    expect(hojeIso(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});

describe('fuzz — entrada não confiável nunca quebra (A10/A46)', () => {
  it('formatoValido nunca lança para texto arbitrário', () => {
    fc.assert(fc.property(fc.string({ maxLength: 60 }), (s) => {
      expect(typeof formatoValido(s)).toBe('boolean');
    }));
  });
  it('codigoConfere só aceita o código exato da matrícula', () => {
    fc.assert(fc.property(
      fc.stringMatching(/^[A-Z0-9-]{3,12}$/),
      fc.stringMatching(/^[A-Z0-9-]{3,12}$/),
      (m1, m2) => {
        const segredo = 'c'.repeat(64);
        const codigo = codigoCartao(m1, segredo);
        if (m1 !== m2) expect(codigoConfere(codigo, m2, segredo)).toBe(false);
        expect(codigoConfere(codigo, m1, segredo)).toBe(true);
      },
    ));
  });
  it('importarAlunosCsv nunca lança e nunca inventa aluno', () => {
    fc.assert(fc.property(fc.string({ maxLength: 500 }), (s) => {
      const r = importarAlunosCsv(s);
      expect(r.validos.length).toBeLessThanOrEqual(5000);
      for (const v of r.validos) expect(v.matricula).toMatch(/^[A-Z0-9][A-Z0-9-]*$/);
    }));
  });
  it('registrarChamada mantém no máximo 1 registro por aluno/dia', () => {
    const statusArb = fc.constantFrom<StatusChamada>('presente', 'falta', 'atraso', 'justificado');
    fc.assert(fc.property(fc.array(statusArb, { minLength: 1, maxLength: 30 }), (statuses) => {
      let registros: Registro[] = [];
      for (const status of statuses) {
        registros = registrarChamada(registros, {
          alunoId: 'a1', turmaId: 't1', data: '2026-12-12', status, origem: 'lista',
          registradoEm: '2026-12-12T11:00:00.000Z', registradoPor: 'Teste',
        }).registros;
      }
      expect(registros).toHaveLength(1);
      expect(registros[0].status).toBe(statuses[statuses.length - 1]);
    }));
  });
  it('resumirAluno: percentual sempre entre 0 e 100', () => {
    const statusArb = fc.constantFrom<StatusChamada>('presente', 'falta', 'atraso', 'justificado');
    fc.assert(fc.property(fc.array(statusArb, { maxLength: 60 }), (statuses) => {
      const registros = statuses.map((status, i) => ({
        alunoId: 'a1', turmaId: 't1',
        data: `2026-${String(1 + Math.floor(i / 28)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`,
        status, origem: 'lista' as const,
        registradoEm: '2026-01-01T11:00:00.000Z', registradoPor: 'Teste',
      }));
      const r = resumirAluno('a1', registros);
      expect(r.percentualPresenca).toBeGreaterThanOrEqual(0);
      expect(r.percentualPresenca).toBeLessThanOrEqual(100);
      expect(r.presentes + r.faltas + r.atrasos + r.justificados).toBe(r.diasLetivos);
    }));
  });
});
