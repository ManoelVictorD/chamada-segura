// Trilha de auditoria LGPD append-only com cadeia de hashes.
//
// Cada evento guarda o hash do anterior: alterar, apagar ou reordenar
// qualquer evento quebra a cadeia e a verificação aponta o primeiro elo
// rompido. É a evidência de quem registrou/corrigiu/exportou o quê —
// sem guardar dado pessoal desnecessário no detalhe (minimização).

import { sha256Hex } from './sha256';
import type { EventoAuditoria, TipoEventoAuditoria } from './types';

export const HASH_GENESIS = '0'.repeat(64);

function hashDoEvento(e: Omit<EventoAuditoria, 'hash'>): string {
  return sha256Hex(
    ['chamada-segura/auditoria/v1', e.seq, e.instante, e.tipo, e.ator, e.detalhe, e.hashAnterior].join('|'),
  );
}

export function registrarEvento(
  trilha: EventoAuditoria[],
  tipo: TipoEventoAuditoria,
  ator: string,
  detalhe: string,
  instante: string = new Date().toISOString(),
): EventoAuditoria[] {
  const anterior = trilha[trilha.length - 1];
  const base: Omit<EventoAuditoria, 'hash'> = {
    seq: trilha.length + 1,
    instante,
    tipo,
    ator: ator.slice(0, 80),
    detalhe: detalhe.slice(0, 300),
    hashAnterior: anterior ? anterior.hash : HASH_GENESIS,
  };
  return [...trilha, { ...base, hash: hashDoEvento(base) }];
}

export interface ResultadoVerificacao {
  integra: boolean;
  total: number;
  /** seq do primeiro elo rompido, ou null se íntegra. */
  primeiroRompido: number | null;
  motivo: string;
}

export function verificarTrilha(trilha: EventoAuditoria[]): ResultadoVerificacao {
  let hashAnterior = HASH_GENESIS;
  for (let i = 0; i < trilha.length; i++) {
    const e = trilha[i];
    if (e.seq !== i + 1) {
      return { integra: false, total: trilha.length, primeiroRompido: e.seq, motivo: `Sequência quebrada: esperado ${i + 1}, encontrado ${e.seq}.` };
    }
    if (e.hashAnterior !== hashAnterior) {
      return { integra: false, total: trilha.length, primeiroRompido: e.seq, motivo: `Elo anterior não confere no evento ${e.seq}.` };
    }
    if (hashDoEvento(e) !== e.hash) {
      return { integra: false, total: trilha.length, primeiroRompido: e.seq, motivo: `Conteúdo alterado no evento ${e.seq}.` };
    }
    hashAnterior = e.hash;
  }
  return { integra: true, total: trilha.length, primeiroRompido: null, motivo: 'Cadeia íntegra: nenhum evento alterado, removido ou reordenado.' };
}
