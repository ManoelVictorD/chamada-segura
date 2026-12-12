// Cartão do aluno sem biometria: código verificável offline.
//
// O cartão impresso traz um código derivado da matrícula + segredo local
// da escola (HMAC-like via SHA-256 com separação de domínio). Quem lê o
// código (digitando ou com leitor USB que emula teclado) registra a
// presença; o sistema confere o código sem rede e sem guardar dado
// biométrico de ninguém. Código vazado não revela a matrícula de outro
// aluno nem serve em outra escola (segredo diferente).
//
// Formato: CS-XXXXXXXXXX-C  (10 caracteres base32 Crockford = 50 bits
// + dígito verificador). Cartões antigos de 6 caracteres não são aceitos:
// reimprimir. Revogação por aluno via versaoCartao na derivação.

import { igualSeguro, sha256Hex } from './sha256';

const ALFABETO = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // Crockford, sem I/L/O/U

function derivar(matricula: string, segredo: string, contexto: string): string {
  return sha256Hex(`chamada-segura/v1/${contexto}:${segredo}:${matricula.trim().toUpperCase()}`);
}

function corpoDoHash(hash: string): string {
  let corpo = '';
  for (let i = 0; i < 10; i++) {
    corpo += ALFABETO[parseInt(hash.slice(i * 2, i * 2 + 2), 16) % 32];
  }
  return corpo;
}

/** Código impresso no cartão do aluno (versão permite revogar por aluno). */
export function codigoCartao(matricula: string, segredo: string, versao = 1): string {
  const corpo = corpoDoHash(derivar(matricula, segredo, `cartao/v${versao}`));
  return `CS-${corpo}-${digitoVerificador(corpo)}`;
}

export function digitoVerificador(corpo: string): string {
  let soma = 0;
  for (let i = 0; i < corpo.length; i++) {
    const v = ALFABETO.indexOf(corpo[i]);
    soma += (v < 0 ? 0 : v) * (i + 2);
  }
  return ALFABETO[soma % 32];
}

/** Normaliza o que foi digitado/lido (maiúsculas, sem espaços). */
export function normalizarCodigo(entrada: string): string {
  return entrada.trim().toUpperCase().replace(/\s+/g, '');
}

const FORMATO = /^CS-([0-9A-HJKMNP-TV-Z]{10})-([0-9A-HJKMNP-TV-Z])$/;

export function formatoValido(codigo: string): boolean {
  const m = FORMATO.exec(normalizarCodigo(codigo));
  if (!m) return false;
  return igualSeguro(digitoVerificador(m[1]), m[2]);
}

/**
 * Confere se o código pertence à matrícula. Comparação em tempo
 * constante; formato inválido retorna false sem lançar exceção.
 */
export function codigoConfere(
  codigo: string, matricula: string, segredo: string, versao = 1,
): boolean {
  if (!formatoValido(codigo)) return false;
  return igualSeguro(normalizarCodigo(codigo), codigoCartao(matricula, segredo, versao));
}

/**
 * Código do dia: alternativa rotativa para a lousa/portaria — muda todo
 * dia, então foto do código de ontem não registra presença hoje.
 */
export function codigoDoDia(
  matricula: string, segredo: string, dataIso: string, versao = 1,
): string {
  const corpo = corpoDoHash(derivar(matricula, segredo, `dia/${dataIso}/v${versao}`));
  return `CS-${corpo}-${digitoVerificador(corpo)}`;
}

/** Gera um segredo local forte (32 bytes hex) com o CSPRNG da plataforma. */
export function gerarSegredo(): string {
  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Barras determinísticas do cartão (visual de código de barras derivado
 * do código): larguras 1–4 para desenhar no cartão imprimível.
 */
export function barrasDoCodigo(codigo: string): number[] {
  const hash = sha256Hex(`chamada-segura/v1/barras:${normalizarCodigo(codigo)}`);
  const barras: number[] = [];
  for (let i = 0; i < 42; i++) {
    barras.push(1 + (parseInt(hash.slice(i, i + 1), 16) % 4));
  }
  return barras;
}
