// Regressões da auditoria 12/12 passadas 3/4 (frente 1, subconjunto C).
import { describe, expect, it } from 'vitest';
import { criarAncora, registrarEvento, verificarTrilha } from '../auditoria';
import { codigoCartao, codigoConfere, formatoValido } from '../cartao';
import { estadoDemo } from '../demo';
import { expurgarAntigos, relatorioCsv, resumirAluno } from '../frequencia';
import type { Aluno, Registro } from '../types';
import { estadoSchema } from '../validate';

const SEGREDO = '0123456789abcdef'.repeat(4);
const reg = (data: string, status: Registro['status']): Registro => ({
  alunoId: 'a1', turmaId: 't1', data, status, origem: 'lista',
  registradoEm: `${data}T11:00:00.000Z`, registradoPor: 'Secretaria',
});

describe('cartão: 50 bits e revogação por versão', () => {
  it('código antigo de 6 caracteres não é aceito', () => {
    expect(formatoValido('CS-ABC123-D')).toBe(false);
    expect(codigoCartao('2026-01', SEGREDO)).toMatch(/^CS-[0-9A-HJKMNP-TV-Z]{10}-/);
  });
  it('revogar (versão+1) invalida o código impresso', () => {
    const antigo = codigoCartao('2026-01', SEGREDO, 1);
    expect(codigoConfere(antigo, '2026-01', SEGREDO, 1)).toBe(true);
    expect(codigoConfere(antigo, '2026-01', SEGREDO, 2)).toBe(false);
  });
});

describe('trilha: canonicalização e âncora anti-truncamento', () => {
  it('ator/detalhe com separador não colidem', () => {
    const a = registrarEvento([], 'turma-criada', 'a|b', 'c', '2026-12-01T10:00:00.000Z');
    const b = registrarEvento([], 'turma-criada', 'a', 'b|c', '2026-12-01T10:00:00.000Z');
    expect(a[0].hash).not.toBe(b[0].hash);
  });
  it('apagar o último evento é detectado pela âncora', () => {
    let t = registrarEvento([], 'turma-criada', 'Secretaria', 'Turma criada.');
    t = registrarEvento(t, 'relatorio-exportado', 'Secretaria', 'Relatório exportado.');
    const ancora = criarAncora(t);
    expect(verificarTrilha(t.slice(0, -1), ancora).integra).toBe(false);
    expect(verificarTrilha(t, ancora).integra).toBe(true);
  });
});

describe('frequência: duplicado, status desconhecido e recência', () => {
  it('duplicado aluno+dia conta um dia só (vale o último)', () => {
    const r = resumirAluno('a1', [reg('2026-12-01', 'falta'), reg('2026-12-01', 'presente')]);
    expect(r.diasLetivos).toBe(1);
    expect(r.presentes).toBe(1);
  });
  it('status desconhecido não vira justificado', () => {
    const estranho = { ...reg('2026-12-01', 'presente'), status: 'inventado' } as unknown as Registro;
    const r = resumirAluno('a1', [estranho]);
    expect(r.diasLetivos).toBe(0);
    expect(r.justificados).toBe(0);
  });
  it('3 faltas antigas sem recência não são risco eterno', () => {
    const registros = [reg('2026-01-05', 'falta'), reg('2026-01-06', 'falta'), reg('2026-01-07', 'falta')];
    expect(resumirAluno('a1', registros, '2026-12-12').riscoEvasao).toBe(false);
    expect(resumirAluno('a1', registros, '2026-01-20').riscoEvasao).toBe(true);
  });
  it('expurgo rejeita retenção e data inválidas sem lançar RangeError cru de Date', () => {
    expect(() => expurgarAntigos([], Number.NaN, '2026-12-12')).toThrow(RangeError);
    expect(() => expurgarAntigos([], -1, '2026-12-12')).toThrow(RangeError);
    expect(() => expurgarAntigos([], 365, '2026-02-30')).toThrow(RangeError);
  });
});

describe('CSV: injeção de fórmula neutralizada', () => {
  it('turma começando com = sai com apóstrofo; CR sai entre aspas', () => {
    const aluno: Aluno = { id: 'a1', nome: 'Ana Souza', matricula: 'M-1', turmaId: 't1', ativo: true };
    const csv = relatorioCsv([aluno], [], '=2+5+cmd|calc');
    expect(csv).toContain("'=2+5");
    const csvCr = relatorioCsv([{ ...aluno, nome: 'Ana\rSouza' }], [], 'Turma');
    expect(csvCr).toContain('"Ana\rSouza"');
  });
});

describe('schema: integridade referencial', () => {
  const base = () => estadoDemo(new Date('2026-12-12T12:00:00'));
  it('aluno em turma inexistente é recusado', () => {
    const estado = base();
    estado.alunos[0].turmaId = 'fantasma';
    expect(estadoSchema.safeParse(estado).success).toBe(false);
  });
  it('matrícula duplicada e registro duplicado são recusados', () => {
    const estado = base();
    estado.alunos[1].matricula = estado.alunos[0].matricula;
    expect(estadoSchema.safeParse(estado).success).toBe(false);
    const estado2 = base();
    estado2.registros.push({ ...estado2.registros[0] });
    expect(estadoSchema.safeParse(estado2).success).toBe(false);
  });
  it('segredo sem entropia e trilha rompida são recusados', () => {
    const estado = base();
    estado.segredoCartao = 'a'.repeat(64);
    expect(estadoSchema.safeParse(estado).success).toBe(false);
    const estado2 = base();
    estado2.auditoria[0].detalhe = 'adulterado';
    expect(estadoSchema.safeParse(estado2).success).toBe(false);
  });
});
