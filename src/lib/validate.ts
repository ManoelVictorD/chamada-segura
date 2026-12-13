// Validação de toda entrada externa (baseline A9): formulários, CSV
// importado e IPC do Electron passam por schema Zod antes de qualquer uso.

import { z } from 'zod';
import { verificarTrilha } from './auditoria';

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
  nome: z.string().trim().min(2).max(60)
    // eslint-disable-next-line no-control-regex -- barrar controles é o objetivo (CSV injection)
    .regex(/^[^=+\-@\t\r\n][^\r\n\u0000-\u001f]*$/, 'Nome de turma inválido.'),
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
  registradoEm: z.string().max(40)
    .refine((v) => !Number.isNaN(Date.parse(v)), 'Instante inválido.'),
  registradoPor: z.string().trim().min(1).max(80),
});

/** Estado completo vindo do disco/IPC — nunca confiar sem validar. */
export const estadoSchema = z.object({
  versao: z.literal(1),
  escola: z.string().max(120),
  // Segredo gerado é 32 bytes hex do CSPRNG; padrão repetido é recusado.
  segredoCartao: z.string().regex(/^[0-9a-f]{64}$/, 'Segredo do cartão inválido.')
    .refine((v) => new Set(v).size >= 8, 'Segredo do cartão sem entropia.'),
  turmas: z.array(turmaSchema.extend({ id: z.string().min(1).max(64) })).max(200),
  alunos: z
    .array(alunoSchema.extend({
      id: z.string().min(1).max(64),
      ativo: z.boolean(),
      versaoCartao: z.number().int().min(1).max(9999).optional(),
    }))
    .max(5000),
  registros: z.array(registroSchema).max(500000),
  auditoria: z
    .array(
      z.object({
        seq: z.number().int().positive(),
        instante: z.string().max(40)
          .refine((v) => !Number.isNaN(Date.parse(v)), 'Instante inválido.'),
        tipo: z.enum([
          'turma-criada', 'aluno-criado', 'aluno-removido', 'chamada-registrada',
          'chamada-corrigida', 'relatorio-exportado', 'dados-exportados-titular',
          'expurgo-executado', 'importacao-csv', 'cartao-revogado', 'dados-reiniciados',
        ]),
        ator: z.string().max(80),
        detalhe: z.string().max(300),
        hashAnterior: z.string().regex(/^[0-9a-f]{64}$/),
        hash: z.string().regex(/^[0-9a-f]{64}$/),
      }),
    )
    .max(200000),
  retencaoDias: z.number().int().min(30).max(3650),
  ancoraAuditoria: z.object({
    total: z.number().int().min(0),
    hashCabeca: z.string().regex(/^[0-9a-f]{64}$/),
    atualizadoEm: z.string().max(40),
  }).optional(),
}).superRefine((estado, ctx) => {
  // Integridade referencial: IDs/matrículas únicos, aluno em turma real,
  // registro de aluno real na turma dele, sem duplicado aluno+dia e
  // cadeia de auditoria íntegra contra a âncora registrada.
  const erro = (message: string) => ctx.addIssue({ code: 'custom', message });
  const turmaIds = new Set<string>();
  for (const t of estado.turmas) {
    if (turmaIds.has(t.id)) erro(`Turma duplicada: ${t.id}`);
    turmaIds.add(t.id);
  }
  const alunoPorId = new Map<string, (typeof estado.alunos)[number]>();
  const matriculas = new Set<string>();
  for (const a of estado.alunos) {
    if (alunoPorId.has(a.id)) erro(`Aluno duplicado: ${a.id}`);
    if (matriculas.has(a.matricula)) erro(`Matrícula duplicada: ${a.matricula}`);
    if (!turmaIds.has(a.turmaId)) erro(`Aluno em turma inexistente: ${a.id}`);
    alunoPorId.set(a.id, a);
    matriculas.add(a.matricula);
  }
  const alunoDia = new Set<string>();
  for (const r of estado.registros) {
    const aluno = alunoPorId.get(r.alunoId);
    if (!aluno) erro(`Registro de aluno inexistente: ${r.alunoId}`);
    else if (aluno.turmaId !== r.turmaId) erro(`Registro em turma trocada: ${r.alunoId}`);
    const chave = `${r.alunoId}|${r.data}`;
    if (alunoDia.has(chave)) erro(`Registro duplicado aluno+dia: ${chave}`);
    alunoDia.add(chave);
  }
  const verificacao = verificarTrilha(
    estado.auditoria,
    estado.ancoraAuditoria
      ? { total: estado.ancoraAuditoria.total, hashCabeca: estado.ancoraAuditoria.hashCabeca }
      : undefined,
  );
  if (!verificacao.integra) erro(`Trilha de auditoria rompida: ${verificacao.motivo}`);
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
