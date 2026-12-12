// Motor de frequência: registro da chamada, estatísticas, alertas de
// evasão e relatórios. Funções puras — o mesmo código roda na demo web,
// no desktop e nos testes.

import type { Aluno, Registro, StatusChamada } from './types';

export interface ResumoAluno {
  alunoId: string;
  diasLetivos: number;
  presentes: number;
  faltas: number;
  atrasos: number;
  justificados: number;
  /** % de presença (presente + atraso contam como presença). */
  percentualPresenca: number;
  faltasConsecutivasAtuais: number;
  maiorSequenciaFaltas: number;
  /** Abaixo de 75% — mínimo legal de frequência (LDB art. 24, VI). */
  abaixoDoMinimoLegal: boolean;
  /** 3+ faltas seguidas: sinal clássico de risco de evasão. */
  riscoEvasao: boolean;
}

const contaPresenca = (s: StatusChamada) => s === 'presente' || s === 'atraso';

export function resumirAluno(alunoId: string, registros: Registro[]): ResumoAluno {
  const doAluno = registros
    .filter((r) => r.alunoId === alunoId)
    .sort((a, b) => a.data.localeCompare(b.data));
  let presentes = 0, faltas = 0, atrasos = 0, justificados = 0;
  let sequencia = 0, maior = 0;
  for (const r of doAluno) {
    if (r.status === 'presente') presentes++;
    else if (r.status === 'falta') faltas++;
    else if (r.status === 'atraso') atrasos++;
    else justificados++;
    if (r.status === 'falta') {
      sequencia++;
      maior = Math.max(maior, sequencia);
    } else {
      sequencia = 0;
    }
  }
  const dias = doAluno.length;
  const percentual = dias === 0 ? 100 : Math.round(((presentes + atrasos) / dias) * 1000) / 10;
  return {
    alunoId,
    diasLetivos: dias,
    presentes,
    faltas,
    atrasos,
    justificados,
    percentualPresenca: percentual,
    faltasConsecutivasAtuais: sequencia,
    maiorSequenciaFaltas: maior,
    abaixoDoMinimoLegal: dias >= 4 && percentual < 75,
    riscoEvasao: sequencia >= 3,
  };
}

export interface ResumoTurma {
  turmaId: string;
  alunosAtivos: number;
  percentualMedio: number;
  emRisco: number;
  abaixoDoMinimo: number;
  resumos: ResumoAluno[];
}

export function resumirTurma(turmaId: string, alunos: Aluno[], registros: Registro[]): ResumoTurma {
  const ativos = alunos.filter((a) => a.turmaId === turmaId && a.ativo);
  const resumos = ativos.map((a) => resumirAluno(a.id, registros));
  const comDias = resumos.filter((r) => r.diasLetivos > 0);
  const media = comDias.length === 0
    ? 100
    : Math.round((comDias.reduce((s, r) => s + r.percentualPresenca, 0) / comDias.length) * 10) / 10;
  return {
    turmaId,
    alunosAtivos: ativos.length,
    percentualMedio: media,
    emRisco: resumos.filter((r) => r.riscoEvasao).length,
    abaixoDoMinimo: resumos.filter((r) => r.abaixoDoMinimoLegal).length,
    resumos,
  };
}

/**
 * Registra (ou corrige) a chamada de um aluno num dia. Idempotente por
 * (aluno, data): registrar de novo corrige o status, nunca duplica.
 * Retorna a nova lista e se foi correção.
 */
export function registrarChamada(
  registros: Registro[],
  novo: Registro,
): { registros: Registro[]; correcao: boolean } {
  const idx = registros.findIndex((r) => r.alunoId === novo.alunoId && r.data === novo.data);
  if (idx === -1) return { registros: [...registros, novo], correcao: false };
  const copia = [...registros];
  copia[idx] = novo;
  return { registros: copia, correcao: true };
}

export function chamadaDoDia(registros: Registro[], turmaId: string, data: string): Map<string, Registro> {
  const mapa = new Map<string, Registro>();
  for (const r of registros) {
    if (r.turmaId === turmaId && r.data === data) mapa.set(r.alunoId, r);
  }
  return mapa;
}

/** Dias letivos registrados (datas distintas), ordenados. */
export function diasLetivos(registros: Registro[], turmaId?: string): string[] {
  const datas = new Set<string>();
  for (const r of registros) {
    if (!turmaId || r.turmaId === turmaId) datas.add(r.data);
  }
  return [...datas].sort();
}

/** Presença por dia para o mapa de calor do relatório. */
export function presencaPorDia(
  registros: Registro[],
  turmaId: string,
): { data: string; percentual: number; total: number }[] {
  return diasLetivos(registros, turmaId).map((data) => {
    const doDia = registros.filter((r) => r.turmaId === turmaId && r.data === data);
    const presentes = doDia.filter((r) => contaPresenca(r.status)).length;
    return {
      data,
      total: doDia.length,
      percentual: doDia.length === 0 ? 0 : Math.round((presentes / doDia.length) * 100),
    };
  });
}

/**
 * Expurgo por retenção (LGPD art. 15/16): remove registros anteriores ao
 * limite. Retorna quantos saíram — o chamador registra na auditoria.
 */
export function expurgarAntigos(
  registros: Registro[],
  retencaoDias: number,
  hojeIso: string,
): { registros: Registro[]; removidos: number } {
  const limite = new Date(`${hojeIso}T00:00:00Z`);
  limite.setUTCDate(limite.getUTCDate() - retencaoDias);
  const limiteIso = limite.toISOString().slice(0, 10);
  const mantidos = registros.filter((r) => r.data >= limiteIso);
  return { registros: mantidos, removidos: registros.length - mantidos.length };
}

function escaparCsv(valor: string): string {
  return /[";\n]/.test(valor) ? `"${valor.replace(/"/g, '""')}"` : valor;
}

/** Relatório de frequência em CSV (separador ; — abre direto no Excel pt-BR). */
export function relatorioCsv(alunos: Aluno[], registros: Registro[], nomeTurma: string): string {
  const linhas = ['turma;matricula;nome;dias_letivos;presentes;faltas;atrasos;justificados;percentual_presenca;faltas_consecutivas;alerta'];
  const ordenados = [...alunos].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  for (const aluno of ordenados) {
    const r = resumirAluno(aluno.id, registros);
    const alerta = r.riscoEvasao ? 'RISCO DE EVASAO' : r.abaixoDoMinimoLegal ? 'ABAIXO DE 75%' : '';
    linhas.push([
      escaparCsv(nomeTurma), escaparCsv(aluno.matricula), escaparCsv(aluno.nome),
      r.diasLetivos, r.presentes, r.faltas, r.atrasos, r.justificados,
      String(r.percentualPresenca).replace('.', ','), r.faltasConsecutivasAtuais, alerta,
    ].join(';'));
  }
  return linhas.join('\n') + '\n';
}

/** Exportação do titular (LGPD art. 18): tudo que existe sobre um aluno. */
export function exportarTitular(aluno: Aluno, registros: Registro[]): string {
  return JSON.stringify(
    {
      titular: { nome: aluno.nome, matricula: aluno.matricula, ativo: aluno.ativo },
      registros: registros
        .filter((r) => r.alunoId === aluno.id)
        .sort((a, b) => a.data.localeCompare(b.data))
        .map((r) => ({ data: r.data, status: r.status, origem: r.origem })),
      observacao: 'Exportação gerada localmente (LGPD art. 18). Nenhum dado biométrico é coletado por este sistema.',
    },
    null,
    2,
  );
}
