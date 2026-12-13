// Auditoria de profundidade 13/12/2026 — cripto.ts não tinha nenhum
// teste direto (fake-indexeddb já era devDependency sem uso); format.ts
// tinha cobertura parcial; e as bordas de frequência (75% exato, recência
// de 30 dias, expurgo no limite), CSV e schemas ganham os limiares exatos.
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { criarAncora, registrarEvento, verificarTrilha } from '../auditoria';
import { barrasDoCodigo, codigoDoDia, digitoVerificador } from '../cartao';
import { cifrarEstado, decifrarEstado } from '../cripto';
import { dataBr, dataCurta, hojeIso, instanteBr, percentualBr, TURNO_ROTULO } from '../format';
import {
  expurgarAntigos, exportarTitular, presencaPorDia, relatorioCsv,
  resumirAluno, resumirTurma,
} from '../frequencia';
import type { Aluno, Registro, StatusChamada } from '../types';
import { estadoSchema, importarAlunosCsv, registroSchema, turmaSchema } from '../validate';
import { estadoDemo } from '../demo';

const aluno = (id: string, nome = id): Aluno => ({
  id, nome, matricula: `M-${id}`, turmaId: 't1', ativo: true,
});
const reg = (alunoId: string, data: string, status: StatusChamada): Registro => ({
  alunoId, turmaId: 't1', data, status, origem: 'lista',
  registradoEm: `${data}T11:00:00.000Z`, registradoPor: 'Secretaria',
});

describe('cripto: envelope AES-GCM em repouso', () => {
  it('ida e volta preserva o estado e não vaza texto claro', async () => {
    const estado = { escola: 'Escola Horizonte', segredo: 'nao-pode-aparecer', alunos: [1, 2] };
    const envelope = await cifrarEstado(estado);
    expect(envelope).not.toContain('nao-pode-aparecer');
    expect(envelope).not.toContain('Horizonte');
    expect(JSON.parse(envelope).v).toBe(2);
    await expect(decifrarEstado(envelope)).resolves.toEqual(estado);
  });

  it('IV aleatório: cifrar duas vezes gera envelopes diferentes', async () => {
    const a = await cifrarEstado({ x: 1 });
    const b = await cifrarEstado({ x: 1 });
    expect(a).not.toBe(b);
    await expect(decifrarEstado(a)).resolves.toEqual({ x: 1 });
    await expect(decifrarEstado(b)).resolves.toEqual({ x: 1 });
  });

  it('envelope adulterado, versão errada e lixo retornam null', async () => {
    const envelope = JSON.parse(await cifrarEstado({ x: 1 })) as { v: number; iv: string; data: string };
    const adulterado = { ...envelope, data: envelope.data.replace(/^./, envelope.data[0] === 'A' ? 'B' : 'A') };
    await expect(decifrarEstado(JSON.stringify(adulterado))).resolves.toBeNull();
    await expect(decifrarEstado(JSON.stringify({ ...envelope, v: 1 }))).resolves.toBeNull();
    await expect(decifrarEstado(JSON.stringify({ v: 2, iv: 42, data: 'x' }))).resolves.toBeNull();
    await expect(decifrarEstado('não é json')).resolves.toBeNull();
    await expect(decifrarEstado('')).resolves.toBeNull();
    await expect(decifrarEstado('null')).resolves.toBeNull();
  });
});

describe('format: datas e percentuais nas bordas', () => {
  it('dataBr/dataCurta convertem e toleram lixo sem quebrar', () => {
    expect(dataBr('2026-01-05')).toBe('05/01/2026');
    expect(dataCurta('2026-01-05')).toBe('05/01');
    expect(dataCurta('lixo')).toBe('lixo');
    expect(dataBr('')).toBe('');
  });

  it('hojeIso usa a data local com zeros', () => {
    expect(hojeIso(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(hojeIso(new Date(2026, 11, 31, 0, 1))).toBe('2026-12-31');
  });

  it('instanteBr formata e devolve a entrada se inválida', () => {
    const instante = new Date(2026, 11, 13, 9, 5).toISOString();
    expect(instanteBr(instante)).toBe('13/12/2026 09:05');
    expect(instanteBr('não é data')).toBe('não é data');
  });

  it('percentualBr e rótulos de turno', () => {
    expect(percentualBr(100)).toBe('100,0%');
    expect(percentualBr(0)).toBe('0,0%');
    expect(TURNO_ROTULO).toMatchObject({ manha: 'Manhã', integral: 'Integral' });
  });
});

describe('frequência: limiares exatos', () => {
  it('exatamente 75% não está abaixo do mínimo legal; 74,9% está', () => {
    const tresDeQuatro = [
      reg('a1', '2026-12-01', 'presente'), reg('a1', '2026-12-02', 'presente'),
      reg('a1', '2026-12-03', 'presente'), reg('a1', '2026-12-04', 'falta'),
    ];
    expect(resumirAluno('a1', tresDeQuatro)).toMatchObject({
      percentualPresenca: 75, abaixoDoMinimoLegal: false,
    });
    const abaixo = [
      ...Array.from({ length: 7 }, (_, i) => reg('a1', `2026-12-0${i + 1}`, 'presente')),
      reg('a1', '2026-12-08', 'falta'), reg('a1', '2026-12-09', 'falta'),
      reg('a1', '2026-12-10', 'falta'),
    ];
    // 7/10 = 70% com dias suficientes.
    expect(resumirAluno('a1', abaixo).abaixoDoMinimoLegal).toBe(true);
    // Poucos dias não acendem o mínimo legal (amostra pequena).
    expect(resumirAluno('a1', [reg('a1', '2026-12-01', 'falta')]).abaixoDoMinimoLegal).toBe(false);
  });

  it('risco de evasão exige recência: 30 dias ainda conta, 31 não', () => {
    const faltas = [
      reg('a1', '2026-11-10', 'falta'), reg('a1', '2026-11-11', 'falta'),
      reg('a1', '2026-11-12', 'falta'),
    ];
    expect(resumirAluno('a1', faltas, '2026-12-12').riscoEvasao).toBe(true); // 30 dias
    expect(resumirAluno('a1', faltas, '2026-12-13').riscoEvasao).toBe(false); // 31 dias
    // Duas faltas seguidas nunca são risco, mesmo recentes.
    expect(resumirAluno('a1', faltas.slice(0, 2), '2026-11-12').riscoEvasao).toBe(false);
  });

  it('turma sem alunos/sem registros: média 100 e zero alertas', () => {
    expect(resumirTurma('t1', [], [])).toMatchObject({
      alunosAtivos: 0, percentualMedio: 100, emRisco: 0, abaixoDoMinimo: 0,
    });
    const inativo = { ...aluno('a9'), ativo: false };
    expect(resumirTurma('t1', [inativo], [reg('a9', '2026-12-01', 'falta')]).alunosAtivos).toBe(0);
  });

  it('presencaPorDia: turma vazia, dia só de faltas e outra turma fora', () => {
    expect(presencaPorDia([], 't1')).toEqual([]);
    const registros = [
      reg('a1', '2026-12-01', 'falta'), reg('a2', '2026-12-01', 'justificado'),
      { ...reg('a3', '2026-12-01', 'presente'), turmaId: 'outra' },
      reg('a1', '2026-12-02', 'atraso'),
    ];
    expect(presencaPorDia(registros, 't1')).toEqual([
      { data: '2026-12-01', total: 2, percentual: 0 },
      { data: '2026-12-02', total: 1, percentual: 100 },
    ]);
  });

  it('expurgo: registro exatamente no limite fica; um dia antes sai', () => {
    const registros = [
      reg('a1', '2026-11-12', 'presente'), // hoje 12/12 menos 30 dias = 12/11
      reg('a1', '2026-11-11', 'presente'),
    ];
    const { registros: mantidos, removidos } = expurgarAntigos(registros, 30, '2026-12-12');
    expect(mantidos.map((r) => r.data)).toEqual(['2026-11-12']);
    expect(removidos).toBe(1);
    expect(() => expurgarAntigos([], 29, '2026-12-12')).toThrow(RangeError);
    expect(() => expurgarAntigos([], 3651, '2026-12-12')).toThrow(RangeError);
    expect(() => expurgarAntigos([], 30, '2026-02-30')).toThrow(RangeError);
  });

  it('CSV neutraliza fórmula em nome/matrícula/turma e ordena por nome', () => {
    const alunos = [aluno('a2', 'Zuleica Prado'), aluno('a1', '+Ana Prado')];
    const csv = relatorioCsv(alunos, [], '=Turma');
    const linhas = csv.trim().split('\n');
    expect(linhas[1]).toContain("'+Ana Prado");
    expect(linhas[1].startsWith("'=Turma;")).toBe(true);
    expect(linhas[2]).toContain('Zuleica Prado');
    expect(csv.endsWith('\n')).toBe(true);
  });

  it('exportação do titular ordena por data e não inclui outro aluno', () => {
    const texto = exportarTitular(aluno('a1', 'Ana Prado'), [
      reg('a1', '2026-12-03', 'falta'), reg('a2', '2026-12-01', 'presente'),
      reg('a1', '2026-12-01', 'presente'),
    ]);
    const dados = JSON.parse(texto) as { registros: { data: string }[] };
    expect(dados.registros.map((r) => r.data)).toEqual(['2026-12-01', '2026-12-03']);
    expect(texto).not.toContain('a2');
  });
});

describe('validação: CSV e schemas nas bordas', () => {
  it('CSV com CRLF, aspas e coluna extra importa o essencial', () => {
    const resultado = importarAlunosCsv(
      'nome;matricula\r\n"Ana Prado";"2026-001";extra\r\nBruno Reis;2026-002\r\n',
    );
    expect(resultado.erros).toEqual([]);
    expect(resultado.validos).toEqual([
      { nome: 'Ana Prado', matricula: '2026-001' },
      { nome: 'Bruno Reis', matricula: '2026-002' },
    ]);
  });

  it('CSV: linha só com nome vira erro com número da linha; limite 0 barra tudo', () => {
    const resultado = importarAlunosCsv('Ana Prado\nBruno Reis;2026-002');
    expect(resultado.validos).toHaveLength(1);
    expect(resultado.erros[0].linha).toBe(1);
    const limitado = importarAlunosCsv('Ana Prado;2026-001', 0);
    expect(limitado.validos).toEqual([]);
    expect(limitado.erros[0].motivo).toContain('Limite de 0');
  });

  it('turma com nome de fórmula é recusada no schema', () => {
    expect(turmaSchema.safeParse({ nome: '=SOMA(A1:A2)', turno: 'manha', anoLetivo: 2026 }).success).toBe(false);
    expect(turmaSchema.safeParse({ nome: '6º ano A', turno: 'manha', anoLetivo: 2026 }).success).toBe(true);
    expect(turmaSchema.safeParse({ nome: '6º ano A', turno: 'madrugada', anoLetivo: 2026 }).success).toBe(false);
    expect(turmaSchema.safeParse({ nome: '6º ano A', turno: 'manha', anoLetivo: 2019 }).success).toBe(false);
  });

  it('registro com status/origem fora da lista é recusado', () => {
    const valido = {
      alunoId: 'a1', turmaId: 't1', data: '2026-12-12', status: 'presente',
      origem: 'cartao', registradoEm: '2026-12-12T11:00:00.000Z', registradoPor: 'Secretaria',
    };
    expect(registroSchema.safeParse(valido).success).toBe(true);
    expect(registroSchema.safeParse({ ...valido, status: 'sumiu' }).success).toBe(false);
    expect(registroSchema.safeParse({ ...valido, origem: 'biometria' }).success).toBe(false);
    expect(registroSchema.safeParse({ ...valido, data: '2026-02-30' }).success).toBe(false);
  });

  it('estado com versão errada é recusado mesmo com o resto válido', () => {
    const demo = estadoDemo(new Date(2026, 11, 12));
    expect(estadoSchema.safeParse(demo).success).toBe(true);
    expect(estadoSchema.safeParse({ ...demo, versao: 2 }).success).toBe(false);
    expect(estadoSchema.safeParse({ ...demo, retencaoDias: 10 }).success).toBe(false);
  });
});

describe('auditoria e cartão: bordas', () => {
  it('âncora de trilha vazia e âncora maior que a trilha', () => {
    expect(criarAncora([])).toEqual({ total: 0, hashCabeca: '0'.repeat(64) });
    expect(verificarTrilha([], criarAncora([])).integra).toBe(true);
    const trilha = registrarEvento([], 'turma-criada', 'Secretaria', 'Turma criada', '2026-12-12T10:00:00.000Z');
    const ancoraFutura = { total: 5, hashCabeca: trilha[0].hash };
    const resultado = verificarTrilha(trilha, ancoraFutura);
    expect(resultado.integra).toBe(false);
    expect(resultado.motivo).toContain('truncada');
  });

  it('barras do código: 42 larguras 1–4 mesmo para entrada lixo', () => {
    for (const entrada of ['', 'lixo', 'CS-0123456789-A']) {
      const barras = barrasDoCodigo(entrada);
      expect(barras).toHaveLength(42);
      expect(barras.every((b) => b >= 1 && b <= 4)).toBe(true);
      expect(barrasDoCodigo(entrada)).toEqual(barras); // determinístico
    }
  });

  it('código do dia muda com versão (revogação) e dígito tolera lixo', () => {
    const segredo = 'a'.repeat(64);
    const v1 = codigoDoDia('2026-001', segredo, '2026-12-12', 1);
    const v2 = codigoDoDia('2026-001', segredo, '2026-12-12', 2);
    expect(v1).not.toBe(v2);
    expect(digitoVerificador('')).toBe('0');
    expect(digitoVerificador('ILOU')).toHaveLength(1); // letras fora do alfabeto valem 0
  });
});
