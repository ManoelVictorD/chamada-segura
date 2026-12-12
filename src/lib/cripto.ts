// Estado da demo web cifrado em repouso: AES-GCM com chave não-extraível
// no IndexedDB (mesmo desenho do agenda-simples). O localStorage guarda
// só o envelope cifrado — segredo do cartão e dados de menores nunca em
// texto claro no navegador. Sem IndexedDB/WebCrypto, nada é persistido
// (sessão em memória), nunca cai para texto claro.

const BANCO = 'chamada-segura';
const LOJA = 'chaves';

function abrirBanco(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const pedido = indexedDB.open(BANCO, 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore(LOJA);
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(pedido.error);
  });
}

async function obterChave(): Promise<CryptoKey> {
  const banco = await abrirBanco();
  const existente = await new Promise<CryptoKey | null>((resolve, reject) => {
    const pedido = banco.transaction(LOJA).objectStore(LOJA).get('estado');
    pedido.onsuccess = () => resolve((pedido.result as CryptoKey) ?? null);
    pedido.onerror = () => reject(pedido.error);
  });
  if (existente) return existente;
  const nova = await globalThis.crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  );
  await new Promise<void>((resolve, reject) => {
    const pedido = banco.transaction(LOJA, 'readwrite').objectStore(LOJA).put(nova, 'estado');
    pedido.onsuccess = () => resolve();
    pedido.onerror = () => reject(pedido.error);
  });
  return nova;
}

function paraBase64(bytes: Uint8Array): string {
  let binario = '';
  for (const b of bytes) binario += String.fromCharCode(b);
  return btoa(binario);
}

function deBase64(texto: string): Uint8Array {
  const binario = atob(texto);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

export async function cifrarEstado(estado: unknown): Promise<string> {
  const chave = await obterChave();
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const dados = new TextEncoder().encode(JSON.stringify(estado));
  const cifrado = await globalThis.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, dados);
  return JSON.stringify({ v: 2, iv: paraBase64(iv), data: paraBase64(new Uint8Array(cifrado)) });
}

/** Decifra o envelope; retorna null se não for envelope válido. */
export async function decifrarEstado(payload: string): Promise<unknown> {
  try {
    const envelope = JSON.parse(payload) as { v?: unknown; iv?: unknown; data?: unknown };
    if (!envelope || envelope.v !== 2 || typeof envelope.iv !== 'string' || typeof envelope.data !== 'string') {
      return null;
    }
    const chave = await obterChave();
    const claro = await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: deBase64(envelope.iv) as BufferSource }, chave,
      deBase64(envelope.data) as BufferSource,
    );
    return JSON.parse(new TextDecoder().decode(claro)) as unknown;
  } catch {
    return null;
  }
}
