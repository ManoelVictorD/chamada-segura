// Chamada Segura — tipos do domínio.
//
// Princípio LGPD (minimização, art. 6º, III): o sistema guarda o mínimo
// para registrar frequência — nome, matrícula interna e turma. NUNCA
// biometria (suspensa pela ANPD nas escolas do Paraná, Despacho 2/2026),
// nunca CPF, nunca foto, nunca geolocalização. Tudo local, sem nuvem.

export type StatusChamada = 'presente' | 'falta' | 'atraso' | 'justificado';

export interface Aluno {
  id: string;
  nome: string;
  /** Matrícula interna da escola (não é CPF nem documento oficial). */
  matricula: string;
  turmaId: string;
  ativo: boolean;
}

export interface Turma {
  id: string;
  nome: string;
  turno: 'manha' | 'tarde' | 'noite' | 'integral';
  anoLetivo: number;
}

export interface Registro {
  alunoId: string;
  turmaId: string;
  /** Data ISO yyyy-mm-dd (dia letivo). */
  data: string;
  status: StatusChamada;
  /** Como foi registrado: lista manual ou código do cartão. */
  origem: 'lista' | 'cartao';
  /** Instante ISO do registro (auditoria). */
  registradoEm: string;
  registradoPor: string;
}

export type TipoEventoAuditoria =
  | 'turma-criada'
  | 'aluno-criado'
  | 'aluno-removido'
  | 'chamada-registrada'
  | 'chamada-corrigida'
  | 'relatorio-exportado'
  | 'dados-exportados-titular'
  | 'expurgo-executado'
  | 'importacao-csv';

export interface EventoAuditoria {
  seq: number;
  instante: string;
  tipo: TipoEventoAuditoria;
  ator: string;
  /** Detalhe sem dado pessoal desnecessário (LGPD art. 6º, III). */
  detalhe: string;
  hashAnterior: string;
  hash: string;
}

export interface Estado {
  versao: 1;
  escola: string;
  /** Segredo local para derivar o código do cartão (nunca sai da máquina). */
  segredoCartao: string;
  turmas: Turma[];
  alunos: Aluno[];
  registros: Registro[];
  auditoria: EventoAuditoria[];
  /** Dias de retenção dos registros antes do expurgo sugerido. */
  retencaoDias: number;
}

export const STATUS_ROTULO: Record<StatusChamada, string> = {
  presente: 'Presente',
  falta: 'Falta',
  atraso: 'Atraso',
  justificado: 'Justificado',
};
