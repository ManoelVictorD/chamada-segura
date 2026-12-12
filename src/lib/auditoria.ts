// Trilha de auditoria LGPD append-only com cadeia de hashes.
//
// Cada evento guarda o hash do anterior: alterar, apagar ou reordenar
// qualquer evento quebra a cadeia e a verificação aponta o primeiro elo
// rompido. Limite honesto: sem chave/âncora fora do arquivo, quem edita
// o arquivo inteiro pode recomputar a cadeia — por isso a âncora
// (total + hash da cabeça) é guardada separada no desktop (com HMAC de
// chave fora do estado) e pode ser exportada na interface. Sem dado
// pessoal desnecessário no detalhe (minimização).

import { sha256Hex } from './sha256';
import type { EventoAuditoria, TipoEventoAuditoria } from './types';

export const HASH_GENESIS = '0'.repeat(64);

function hashDoEvento(e: Omit<EventoAuditoria, 'hash'>): string {
  // Serialização canônica JSON (array): sem ambiguidade de separador —
  // ator "a|b"+detalhe "c" nunca colide com ator "a"+detalhe "b|c".
  return sha256Hex(JSON.stringify([
    'chamada-segura/auditoria/v2', e.seq, e.instante, e.tipo, e.ator, e.detalhe, e.hashAnterior,
  ]));
}

function hashDoEventoV1(e: Omit<EventoAuditoria, 'hash'>): string {
  return sha256Hex(
    ['chamada-segura/auditoria/v1', e.seq, e.instante, e.tipo, e.ator, e.detalhe, e.hashAnterior].join('|'),
  );
}

export interface AncoraAuditoria {
  total: number;
  hashCabeca: string;
}

/** Âncora externa da trilha: guarde fora do arquivo de estado. */
export function criarAncora(trilha: EventoAuditoria[]): AncoraAuditoria {
  return {
    total: trilha.length,
    hashCabeca: trilha.length ? trilha[trilha.length - 1].hash : HASH_GENESIS,
  };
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

export function verificarTrilha(
  trilha: EventoAuditoria[],
  ancora?: AncoraAuditoria,
): ResultadoVerificacao {
  let hashAnterior = HASH_GENESIS;
  for (let i = 0; i < trilha.length; i++) {
    const e = trilha[i];
    if (e.seq !== i + 1) {
      return { integra: false, total: trilha.length, primeiroRompido: e.seq, motivo: `Sequência quebrada: esperado ${i + 1}, encontrado ${e.seq}.` };
    }
    if (e.hashAnterior !== hashAnterior) {
      return { integra: false, total: trilha.length, primeiroRompido: e.seq, motivo: `Elo anterior não confere no evento ${e.seq}.` };
    }
    if (hashDoEvento(e) !== e.hash && hashDoEventoV1(e) !== e.hash) {
      return { integra: false, total: trilha.length, primeiroRompido: e.seq, motivo: `Conteúdo alterado no evento ${e.seq}.` };
    }
    hashAnterior = e.hash;
  }
  if (ancora) {
    if (trilha.length < ancora.total) {
      return { integra: false, total: trilha.length, primeiroRompido: trilha.length + 1, motivo: `Trilha truncada: a âncora externa tinha ${ancora.total} eventos, restam ${trilha.length}.` };
    }
    const naAncora = ancora.total === 0 ? HASH_GENESIS : trilha[ancora.total - 1]?.hash;
    if (naAncora !== ancora.hashCabeca) {
      return { integra: false, total: trilha.length, primeiroRompido: ancora.total, motivo: 'Cabeça da trilha não confere com a âncora externa.' };
    }
  }
  return { integra: true, total: trilha.length, primeiroRompido: null, motivo: 'Cadeia íntegra: nenhum evento alterado, removido ou reordenado.' };
}
