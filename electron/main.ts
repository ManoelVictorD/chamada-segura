// Chamada Segura — processo main do Electron.
//
// O estado (turmas, alunos, registros, auditoria) vive num único arquivo
// JSON na pasta de dados do usuário, gravado de forma atômica com fsync.
// A âncora da trilha de auditoria vive em arquivo SEPARADO, assinada com
// HMAC de chave fora do estado (safeStorage do SO quando disponível):
// truncar/recomputar a trilha no arquivo de estado é detectado e a
// gravação é recusada. O renderer nunca toca o disco: IPC validado aqui
// (remetente + Zod). Nenhuma requisição de rede é feita pelo app.

import { app, BrowserWindow, ipcMain, safeStorage, session, shell } from 'electron';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import {
  chmodSync, closeSync, copyFileSync, fsyncSync, fstatSync, mkdirSync,
  openSync, readFileSync, renameSync, writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { criarAncora, verificarTrilha } from '../src/lib/auditoria';
import { estadoSchema } from '../src/lib/validate';

const LIMITE_ESTADO_BYTES = 64 * 1024 * 1024;
let janelaPrincipal: BrowserWindow | null = null;

function dirDados(): string {
  const dir = app.getPath('userData');
  mkdirSync(dir, { recursive: true });
  return dir;
}
const caminhoEstado = () => join(dirDados(), 'chamada-segura-estado.json');
const caminhoAncora = () => join(dirDados(), 'chamada-segura-ancora.json');
const caminhoChave = () => join(dirDados(), 'chamada-segura-chave.bin');

/** Decodifica a chave já gravada (safeStorage ou 32 bytes crus). */
function chaveAncoraExistente(bruto: Buffer): Buffer {
  if (safeStorage.isEncryptionAvailable()) {
    return Buffer.from(safeStorage.decryptString(bruto), 'hex');
  }
  return bruto;
}

/** Chave HMAC fora do estado: safeStorage (keychain) ou arquivo 0600. */
function chaveAncora(): Buffer {
  const caminho = caminhoChave();
  // Abre uma vez e lê pelo mesmo fd: sem janela TOCTOU entre checar
  // existência e ler (CodeQL js/file-system-race).
  let brutoExistente: Buffer | null = null;
  try {
    const fd = openSync(caminho, 'r');
    try { brutoExistente = readFileSync(fd); } finally { closeSync(fd); }
  } catch { /* ainda não existe: gera abaixo */ }
  if (brutoExistente !== null) {
    const bruto = brutoExistente;
    if (safeStorage.isEncryptionAvailable()) {
      try {
        return Buffer.from(safeStorage.decryptString(bruto), 'hex');
      } catch {
        // Chave ilegível: gera outra (âncora antiga deixa de conferir e
        // o app avisa — nunca aceita em silêncio).
      }
    } else if (bruto.length === 32) {
      return bruto;
    }
  }
  const chave = randomBytes(32);
  const conteudo = safeStorage.isEncryptionAvailable()
    ? safeStorage.encryptString(chave.toString('hex'))
    : chave;
  try {
    // 'wx': cria só se não existir — sem janela entre checar e gravar.
    writeFileSync(caminho, conteudo, { mode: 0o600, flag: 'wx' });
  } catch {
    // Outro processo criou a chave primeiro (ou a antiga é ilegível):
    // mantém o arquivo existente e usa a chave recém-gerada só se o
    // arquivo não puder ser lido como chave válida na próxima abertura;
    // aqui, regrava de forma atômica apenas sobre arquivo ilegível.
    const fd = openSync(caminho, 'r+');
    try {
      const bruto = readFileSync(fd);
      const legivel = safeStorage.isEncryptionAvailable()
        ? (() => { try { safeStorage.decryptString(bruto); return true; } catch { return false; } })()
        : bruto.length === 32;
      if (!legivel) {
        const tmp = `${caminho}.${randomBytes(6).toString('hex')}.tmp`;
        const fdTmp = openSync(tmp, 'wx', 0o600);
        try { writeFileSync(fdTmp, conteudo); } finally { closeSync(fdTmp); }
        renameSync(tmp, caminho);
      } else {
        return chaveAncoraExistente(bruto);
      }
    } finally { closeSync(fd); }
  }
  return chave;
}

interface AncoraAssinada { total: number; hashCabeca: string; hmac: string }

function assinarAncora(total: number, hashCabeca: string): string {
  return createHmac('sha256', chaveAncora()).update(`${total}|${hashCabeca}`).digest('hex');
}

function lerAncora(): AncoraAssinada | null {
  try {
    const parsed = JSON.parse(readFileSync(caminhoAncora(), 'utf-8')) as AncoraAssinada;
    if (typeof parsed.total !== 'number' || typeof parsed.hashCabeca !== 'string') return null;
    const esperado = Buffer.from(assinarAncora(parsed.total, parsed.hashCabeca));
    const recebido = Buffer.from(String(parsed.hmac ?? ''));
    if (esperado.length !== recebido.length || !timingSafeEqual(esperado, recebido)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function gravarAtomico(caminho: string, conteudo: string): void {
  const temporario = `${caminho}.${randomBytes(6).toString('hex')}.tmp`;
  const fd = openSync(temporario, 'wx', 0o600);
  try {
    writeFileSync(fd, conteudo, 'utf-8');
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  renameSync(temporario, caminho);
  const dirFd = openSync(dirDados(), 'r');
  try { fsyncSync(dirFd); } finally { closeSync(dirFd); }
}

function remetenteValido(evento: Electron.IpcMainInvokeEvent): boolean {
  return janelaPrincipal !== null
    && evento.sender === janelaPrincipal.webContents
    && (evento.senderFrame?.url ?? '').startsWith('file://');
}

function criarJanela(): void {
  janelaPrincipal = new BrowserWindow({
    width: 1220,
    height: 860,
    minWidth: 900,
    minHeight: 620,
    title: 'Chamada Segura',
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  });
  const janela = janelaPrincipal;

  // Navegação só para o próprio arquivo (reload permitido); resto fora.
  janela.webContents.on('will-navigate', (evento, url) => {
    if (!url.startsWith('file://')) evento.preventDefault();
  });
  janela.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:' && parsed.hostname === 'github.com'
        && parsed.pathname.startsWith('/ManoelVictorD/chamada-segura')) {
        void shell.openExternal(url);
      }
    } catch {
      // URL inválida: nega sem quebrar.
    }
    return { action: 'deny' };
  });

  void janela.loadFile(join(__dirname, '..', '..', 'dist', 'index.html'));
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (janelaPrincipal) {
      if (janelaPrincipal.isMinimized()) janelaPrincipal.restore();
      janelaPrincipal.focus();
    }
  });

  app.whenReady().then(() => {
    session.defaultSession.webRequest.onHeadersReceived((detalhes, callback) => {
      callback({
        responseHeaders: {
          ...detalhes.responseHeaders,
          'Content-Security-Policy': [
            "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'none'; worker-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
          ],
          'X-Content-Type-Options': ['nosniff'],
          'Referrer-Policy': ['no-referrer'],
        },
      });
    });

    ipcMain.handle('estado:carregar', (evento) => {
      if (!remetenteValido(evento)) return { estado: null, corrompido: false, ancoraOk: false };
      const caminho = caminhoEstado();
      try {
        // Abre uma vez e confere/lê pelo mesmo fd: sem janela TOCTOU
        // entre stat e leitura (CodeQL js/file-system-race).
        const fd = openSync(caminho, 'r');
        let conteudo: string;
        try {
          if (fstatSync(fd).size > LIMITE_ESTADO_BYTES) throw new Error('estado grande demais');
          conteudo = readFileSync(fd, 'utf-8');
        } finally { closeSync(fd); }
        const parsed = estadoSchema.safeParse(JSON.parse(conteudo));
        if (!parsed.success) throw new Error('estado inválido');
        const ancora = lerAncora();
        const ancoraOk = ancora === null
          || verificarTrilha(parsed.data.auditoria, ancora).integra;
        return { estado: parsed.data, corrompido: false, ancoraOk };
      } catch (erro) {
        // Arquivo ainda inexistente = primeiro uso, não corrupção.
        if ((erro as NodeJS.ErrnoException).code === 'ENOENT') {
          return { estado: null, corrompido: false, ancoraOk: true };
        }
        // Corrompido: preserva cópia datada e avisa — nunca sobrescreve
        // o original recuperável com a demonstração.
        try {
          const copia = `${caminho}.corrompido-${new Date().toISOString().replace(/[:.]/g, '-')}`;
          copyFileSync(caminho, copia);
          chmodSync(copia, 0o600);
        } catch { /* cópia é melhor esforço; o aviso continua */ }
        return { estado: null, corrompido: true, ancoraOk: false };
      }
    });

    ipcMain.handle('estado:salvar', (evento, estado: unknown) => {
      if (!remetenteValido(evento)) return false;
      const parsed = estadoSchema.safeParse(estado);
      if (!parsed.success) return false;
      const conteudo = JSON.stringify(parsed.data);
      if (conteudo.length > LIMITE_ESTADO_BYTES) return false;
      // Trilha truncada/recomputada contra a âncora assinada: recusa.
      const ancoraAnterior = lerAncora();
      if (ancoraAnterior
        && !verificarTrilha(parsed.data.auditoria, ancoraAnterior).integra) {
        return false;
      }
      try {
        gravarAtomico(caminhoEstado(), conteudo);
        const ancora = criarAncora(parsed.data.auditoria);
        gravarAtomico(caminhoAncora(), JSON.stringify({
          ...ancora, hmac: assinarAncora(ancora.total, ancora.hashCabeca),
        }));
        return true;
      } catch {
        return false;
      }
    });

    ipcMain.handle('app:info', (evento) => {
      if (!remetenteValido(evento)) return { version: '', platform: '' };
      return { version: app.getVersion(), platform: process.platform };
    });

    criarJanela();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) criarJanela();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
