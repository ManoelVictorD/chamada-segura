// Validação de toda entrada externa (baseline A9): formulários, CSV
// importado e IPC do Electron passam por schema Zod antes de qualquer uso.

import { z } from 'zod';

export const nomeSchema = z
  .string()
  .trim()
  .min(2, 'Nome muito curto.')
  .max(120, 'Nome muito longo.')
  .regex(/^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u, 'Nome com caracteres inválidos.');

export const matriculaSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(3, 'Matrícula muito curta.')
  .max(20, 'Matrícula muito longa.')
  .regex(/^[A-Z0-9][A-Z0-9-]*$/, 'Matrícula: use letras, números e hífen.');

export const turmaSchema = z.object({
  nome: z.string().trim().min(2).max(60),
  turno: z.enum(['manha', 'tarde', 'noite', 'integral']),
  anoLetivo: z.number().int().min(2020).max(2100),
});

export const alunoSchema = z.object({
  nome: nomeSchema,
  matricula: matriculaSchema,
  turmaId: z.string().min(1).max(64),
});

export const dataIsoSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida.')
  .refine((d) => {
    const dt = new Date(`${d}T00:00:00Z`);
    return !Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === d;
  }, 'Data inexistente no calendário.');

export const registroSchema = z.object({
  alunoId: z.string().min(1).max(64),
  turmaId: z.string().min(1).max(64),
  data: dataIsoSchema,
  status: z.enum(['presente', 'falta', 'atraso', 'justificado']),
  origem: z.enum(['lista', 'cartao']),
  registradoEm: z.string().max(40),
  registradoPor: z.string().trim().min(1).max(80),
});

/** Estado completo vindo do disco/IPC — nunca confiar sem validar. */
export const estadoSchema = z.object({
  versao: z.literal(1),
  escola: z.string().max(120),
  segredoCartao: z.string().min(32).max(128),
  turmas: z.array(turmaSchema.extend({ id: z.string().min(1).max(64) })).max(500),
  alunos: z
    .array(alunoSchema.extend({ id: z.string().min(1).max(64), ativo: z.boolean() }))
    .max(20000),
  registros: z.array(registroSchema).max(2000000),
  auditoria: z
    .array(
      z.object({
        seq: z.number().int().positive(),
        instante: z.string().max(40),
        tipo: z.enum([
          'turma-criada', 'aluno-criado', 'aluno-removido', 'chamada-registrada',
          'chamada-corrigida', 'relatorio-exportado', 'dados-exportados-titular',
          'expurgo-executado', 'importacao-csv',
        ]),
        ator: z.string().max(80),
        detalhe: z.string().max(300),
        hashAnterior: z.string().regex(/^[0-9a-f]{64}$/),
        hash: z.string().regex(/^[0-9a-f]{64}$/),
      }),
    )
    .max(1000000),
  retencaoDias: z.number().int().min(30).max(3650),
});

export interface LinhaCsvAluno {
  nome: string;
  matricula: string;
}

export interface ResultadoImportacao {
  validos: LinhaCsvAluno[];
  erros: { linha: number; motivo: string }[];
}

/**
 * Importa alunos de CSV `nome;matricula` (ou vírgula). Cada linha é
 * validada; linha ruim vira erro reportado, nunca quebra a importação
 * nem entra pela metade (baseline A10).
 */
export function importarAlunosCsv(texto: string, limite = 5000): ResultadoImportacao {
  const validos: LinhaCsvAluno[] = [];
  const erros: { linha: number; motivo: string }[] = [];
  const linhas = texto.split(/\r?\n/);
  const matriculasVistas = new Set<string>();
  for (let i = 0; i < linhas.length; i++) {
    const bruta = linhas[i].trim();
    if (!bruta) continue;
    if (i === 0 && /nome/i.test(bruta) && /matr/i.test(bruta)) continue; // cabeçalho
    if (validos.length >= limite) {
      erros.push({ linha: i + 1, motivo: `Limite de ${limite} alunos por importação.` });
      break;
    }
    const separador = bruta.includes(';') ? ';' : ',';
    const partes = bruta.split(separador).map((p) => p.trim().replace(/^"|"$/g, ''));
    if (partes.length < 2) {
      erros.push({ linha: i + 1, motivo: 'Esperado: nome;matricula.' });
      continue;
    }
    const nome = nomeSchema.safeParse(partes[0]);
    const matricula = matriculaSchema.safeParse(partes[1]);
    if (!nome.success) {
      erros.push({ linha: i + 1, motivo: nome.error.issues[0]?.message ?? 'Nome inválido.' });
      continue;
    }
    if (!matricula.success) {
      erros.push({ linha: i + 1, motivo: matricula.error.issues[0]?.message ?? 'Matrícula inválida.' });
      continue;
    }
    if (matriculasVistas.has(matricula.data)) {
      erros.push({ linha: i + 1, motivo: `Matrícula duplicada no arquivo: ${matricula.data}.` });
      continue;
    }
    matriculasVistas.add(matricula.data);
    validos.push({ nome: nome.data, matricula: matricula.data });
  }
  return { validos, erros };
}
