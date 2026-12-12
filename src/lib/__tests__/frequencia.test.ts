import { describe, expect, it } from 'vitest';
import {
  chamadaDoDia, diasLetivos, exportarTitular, expurgarAntigos, presencaPorDia,
  registrarChamada, relatorioCsv, resumirAluno, resumirTurma,
} from '../frequencia';
import type { Aluno, Registro, StatusChamada } from '../types';

const aluno = (id: string, nome = id): Aluno => ({
  id, nome, matricula: `M-${id}`, turmaId: 't1', ativo: true,
});
const reg = (alunoId: string, data: string, status: StatusChamada): Registro => ({
  alunoId, turmaId: 't1', data, status, origem: 'lista',
  registradoEm: `${data}T11:00:00.000Z`, registradoPor: 'Secretaria',
});

describe('resumirAluno', () => {
  it('sem registros: 0% (sem inventar presença) e nenhum alerta', () => {
    const r = resumirAluno('a1', []);
    expect(r.percentualPresenca).toBe(0);
    expect(r.riscoEvasao).toBe(false);
    expect(r.abaixoDoMinimoLegal).toBe(false);
  });
  it('atraso conta como presença; justificado não', () => {
    const registros = [
      reg('a1', '2026-12-01', 'presente'), reg('a1', '2026-12-02', 'atraso'),
      reg('a1', '2026-12-03', 'justificado'), reg('a1', '2026-12-04', 'falta'),
    ];
    const r = resumirAluno('a1', registros);
    expect(r.percentualPresenca).toBe(50);
    expect(r.presentes).toBe(1);
    expect(r.atrasos).toBe(1);
  });
  it('3 faltas seguidas acendem risco de evasão', () => {
    const registros = [
      reg('a1', '2026-12-01', 'presente'), reg('a1', '2026-12-02', 'falta'),
      reg('a1', '2026-12-03', 'falta'), reg('a1', '2026-12-04', 'falta'),
    ];
    const r = resumirAluno('a1', registros);
    expect(r.riscoEvasao).toBe(true);
    expect(r.faltasConsecutivasAtuais).toBe(3);
  });
  it('presença quebra a sequência de faltas', () => {
    const registros = [
      reg('a1', '2026-12-01', 'falta'), reg('a1', '2026-12-02', 'falta'),
      reg('a1', '2026-12-03', 'falta'), reg('a1', '2026-12-04', 'presente'),
    ];
    const r = resumirAluno('a1', registros);
    expect(r.riscoEvasao).toBe(false);
    expect(r.maiorSequenciaFaltas).toBe(3);
    expect(r.faltasConsecutivasAtuais).toBe(0);
  });
  it('abaixo de 75% com dias suficientes marca o mínimo legal (LDB)', () => {
    const registros = Array.from({ length: 10 }, (_, i) =>
      reg('a1', `2026-12-${String(i + 1).padStart(2, '0')}`, i < 7 ? 'presente' : 'falta'));
    expect(resumirAluno('a1', registros).abaixoDoMinimoLegal).toBe(true);
  });
  it('registros de outro aluno não entram', () => {
    const r = resumirAluno('a1', [reg('a2', '2026-12-01', 'falta')]);
    expect(r.diasLetivos).toBe(0);
  });
  it('ordem dos registros não importa (ordena por data)', () => {
    const registros = [
      reg('a1', '2026-12-04', 'falta'), reg('a1', '2026-12-01', 'presente'),
      reg('a1', '2026-12-03', 'falta'), reg('a1', '2026-12-02', 'falta'),
    ];
    expect(resumirAluno('a1', registros).faltasConsecutivasAtuais).toBe(3);
  });
});

describe('registrarChamada — idempotência', () => {
  it('registra novo e corrige sem duplicar', () => {
    const primeira = registrarChamada([], reg('a1', '2026-12-01', 'falta'));
    expect(primeira.correcao).toBe(false);
    const segunda = registrarChamada(primeira.registros, reg('a1', '2026-12-01', 'presente'));
    expect(segunda.correcao).toBe(true);
    expect(segunda.registros).toHaveLength(1);
    expect(segunda.registros[0].status).toBe('presente');
  });
  it('dias diferentes coexistem', () => {
    const { registros } = registrarChamada([reg('a1', '2026-12-01', 'presente')], reg('a1', '2026-12-02', 'falta'));
    expect(registros).toHaveLength(2);
  });
});

describe('resumirTurma / chamadaDoDia / diasLetivos / presencaPorDia', () => {
  const alunos = [aluno('a1', 'Ana'), aluno('a2', 'Beto'), { ...aluno('a3', 'Cida'), ativo: false }];
  const registros = [
    reg('a1', '2026-12-01', 'presente'), reg('a2', '2026-12-01', 'falta'),
    reg('a1', '2026-12-02', 'presente'), reg('a2', '2026-12-02', 'presente'),
  ];
  it('turma conta só ativos e calcula média', () => {
    const r = resumirTurma('t1', alunos, registros);
    expect(r.alunosAtivos).toBe(2);
    expect(r.percentualMedio).toBe(75);
  });
  it('chamadaDoDia indexa por aluno', () => {
    const mapa = chamadaDoDia(registros, 't1', '2026-12-01');
    expect(mapa.get('a1')?.status).toBe('presente');
    expect(mapa.size).toBe(2);
  });
  it('diasLetivos lista datas distintas ordenadas', () => {
    expect(diasLetivos(registros, 't1')).toEqual(['2026-12-01', '2026-12-02']);
  });
  it('presencaPorDia calcula percentual do dia', () => {
    expect(presencaPorDia(registros, 't1')).toEqual([
      { data: '2026-12-01', total: 2, percentual: 50 },
      { data: '2026-12-02', total: 2, percentual: 100 },
    ]);
  });
});

describe('expurgarAntigos — retenção LGPD', () => {
  it('remove só o que passou do prazo', () => {
    const registros = [reg('a1', '2020-01-01', 'presente'), reg('a1', '2026-12-01', 'presente')];
    const { registros: mantidos, removidos } = expurgarAntigos(registros, 365, '2026-12-12');
    expect(removidos).toBe(1);
    expect(mantidos[0].data).toBe('2026-12-01');
  });
  it('nada além do prazo: zero removidos', () => {
    const { removidos } = expurgarAntigos([reg('a1', '2026-12-01', 'presente')], 1825, '2026-12-12');
    expect(removidos).toBe(0);
  });
});

describe('relatorioCsv / exportarTitular', () => {
  it('CSV com cabeçalho, separador ; e percentual com vírgula', () => {
    const registros = [
      reg('a1', '2026-12-01', 'presente'), reg('a1', '2026-12-02', 'presente'),
      reg('a1', '2026-12-03', 'falta'),
    ];
    const csv = relatorioCsv([aluno('a1', 'Ana Souza')], registros, '6º ano A');
    expect(csv.split('\n')[0]).toContain('percentual_presenca');
    expect(csv).toContain('Ana Souza');
    expect(csv).toContain('66,7');
  });
  it('CSV escapa nome com ponto e vírgula', () => {
    const csv = relatorioCsv([aluno('a1', 'Ana; Souza')], [], '6º ano A');
    expect(csv).toContain('"Ana; Souza"');
  });
  it('alerta de evasão aparece no CSV', () => {
    const registros = [
      reg('a1', '2026-12-01', 'falta'), reg('a1', '2026-12-02', 'falta'), reg('a1', '2026-12-03', 'falta'),
    ];
    expect(relatorioCsv([aluno('a1')], registros, 'T')).toContain('RISCO DE EVASAO');
  });
  it('exportação do titular traz só os registros dele, sem biometria', () => {
    const json = exportarTitular(aluno('a1', 'Ana'), [reg('a1', '2026-12-01', 'presente'), reg('a2', '2026-12-01', 'falta')]);
    const dados = JSON.parse(json) as { registros: unknown[]; observacao: string };
    expect(dados.registros).toHaveLength(1);
    expect(dados.observacao).toContain('biométrico');
  });
});
