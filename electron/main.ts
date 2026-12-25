// Chamada Segura — processo main do Electron.
//
// O estado (turmas, alunos, registros, auditoria) vive num único arquivo
// JSON na pasta de dados do usuário, gravado de forma atômica com fsync.
// A âncora da trilha de auditoria vive em arquivo SEPARADO, assinada com
// HMAC de chave fora do estado (safeStorage do SO quando disponível):
// truncar/recomputar a trilha no arquivo de estado é detectado e a
// gravação é recusada. O renderer nunca toca o disco: IPC validado aqui
// (remetente + Zod). Nenhuma requisição de rede é feita pelo app.

import { app, BrowserWindow, crashReporter, ipcMain, safeStorage, session, shell } from 'electron';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import {
  chmodSync, closeSync, constants, copyFileSync, fchmodSync, fsyncSync,
  fstatSync, ftruncateSync, mkdirSync, openSync, readFileSync, readSync,
  renameSync, writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { autoUpdater } from 'electron-updater';
import { instalarProtocoloApp, registrarEsquemaApp, URL_APP } from './protocolo';
import {
  canalProtegido, esquemaDeUmArgumento, esquemaSemArgumentos,
  permissaoConcedida, urlSemFragmento,
} from '../src/lib/ipcSeguranca';
import { criarAncora, verificarTrilha } from '../src/lib/auditoria';
import { estadoSchema } from '../src/lib/validate';
import type { Estado } from '../src/lib/types';

// Relatório de falha local (A128, ESP-08): o minidump fica no disco do
// usuário, na pasta de dados do app. uploadToServer false significa
// nenhum envio, nunca; envio futuro só com opt-in explícito do usuário,
// que não existe hoje. Nada sai da máquina.
crashReporter.start({ submitURL: '', uploadToServer: false, compress: true });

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
  const chave = randomBytes(32);
  const conteudo = safeStorage.isEncryptionAvailable()
    ? safeStorage.encryptString(chave.toString('hex'))
    : chave;
  // Um único fd para criar/ler/regravar (verificação final r2 13/12):
  // nunca checar existência e reabrir pelo caminho (CodeQL
  // js/file-system-race #10). O_NOFOLLOW (POSIX) recusa symlink
  // plantado no lugar do arquivo; a instância única do app
  // (requestSingleInstanceLock) serializa o acesso entre processos
  // do próprio app. Tudo o que segue opera no fd já aberto.
  const flags = constants.O_RDWR | constants.O_CREAT | constants.O_APPEND
    | (constants.O_NOFOLLOW ?? 0);
  const fd = openSync(caminho, flags, 0o600);
  try {
    fchmodSync(fd, 0o600);
    const tamanho = fstatSync(fd).size;
    if (tamanho > 0) {
      const bruto = Buffer.alloc(tamanho);
      readSync(fd, bruto, 0, tamanho, 0);
      const legivel = safeStorage.isEncryptionAvailable()
        ? (() => { try { safeStorage.decryptString(bruto); return true; } catch { return false; } })()
        : bruto.length === 32;
      if (legivel) return chaveAncoraExistente(bruto);
      // Ilegível: regrava no mesmo fd (trunca + escreve + fsync); a
      // âncora antiga deixa de conferir e o app avisa — nunca em silêncio.
      ftruncateSync(fd, 0);
    }
    writeFileSync(fd, conteudo);
    fsyncSync(fd);
    return chave;
  } finally {
    closeSync(fd);
  }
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

// ESP-08 (A159): nenhuma permissão de plataforma é estritamente
// necessária ao produto. Sem câmera, microfone, geolocalização,
// notificação, área de transferência nem dispositivo: arquivo entra e
// sai pelo IPC validado e pelos diálogos nativos. A lista vazia é a
// decisão nomeada; permissão nova só entra aqui com necessidade provada.
const PERMISSOES_NECESSARIAS: readonly string[] = [];

function urlPropria(): string {
  return URL_APP;
}

function senderEsperado(): unknown {
  return janelaPrincipal?.webContents ?? null;
}

// Permissão negada por padrão (ESP-08): pedido e checagem síncrona só
// passam para permissão nomeada acima, no quadro principal e na URL
// própria. Todo o resto, inclusive origem estranha e quadro embutido,
// recebe não.
function registrarPermissoesNegadasPorPadrao(): void {
  session.defaultSession.setPermissionRequestHandler((_webContents, permissao, callback, detalhes) => {
    callback(
      permissaoConcedida(permissao, PERMISSOES_NECESSARIAS)
      && detalhes.isMainFrame
      && urlSemFragmento(detalhes.requestingUrl) === urlPropria(),
    );
  });
  session.defaultSession.setPermissionCheckHandler((_webContents, permissao, _origem, detalhes) => (
    permissaoConcedida(permissao, PERMISSOES_NECESSARIAS)
    && detalhes.isMainFrame
    && urlSemFragmento(detalhes.requestingUrl ?? '') === urlPropria()
  ));
}

// Atualização pelo electron-updater nas Releases do GitHub, só no app
// empacotado. Limite honesto, sem fingir assinatura: não há certificado
// de assinatura de código. No Linux, o AppImage baixa o pacote novo e
// confere o sha512 publicado no latest-linux.yml da Release, servido
// por HTTPS pelo GitHub; o pacote deb não se atualiza sozinho e segue
// pela instalação manual da Release. Sem Release publicada ou sem
// rede, a checagem falha em silêncio para o usuário e o app segue
// funcionando local, sem dado do estado na requisição.
function verificarAtualizacoes(): void {
  if (!app.isPackaged) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('error', () => {
    // Sem atualização disponível ou sem rede: nada a fazer nesta abertura.
  });
  void autoUpdater.checkForUpdatesAndNotify().catch(() => {
    // Mesmo tratamento do evento de erro acima.
  });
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
  janela.on('closed', () => { if (janelaPrincipal === janela) janelaPrincipal = null; });

  // Navegação só para o próprio index.html (reload permitido); qualquer
  // outro file:// ou esquema é recusado (auditoria quíntupla 15/12).
  const urlPropria = URL_APP;
  janela.webContents.on('will-navigate', (evento, url) => {
    if (url !== urlPropria) evento.preventDefault();
  });
  janela.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      // Destino nomeado exato (ESP-08, 2026-12-25): o caminho do
      // repositório ou um caminho abaixo dele. Prefixo puro aceitaria
      // um repositório vizinho de nome parecido.
      if (parsed.protocol === 'https:' && parsed.hostname === 'github.com'
        && (parsed.pathname === '/ManoelVictorD/chamada-segura'
          || parsed.pathname.startsWith('/ManoelVictorD/chamada-segura/'))) {
        void shell.openExternal(url);
      }
    } catch {
      // URL inválida: nega sem quebrar.
    }
    return { action: 'deny' };
  });

  void janela.loadURL(URL_APP);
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

  registrarEsquemaApp();

app.whenReady().then(() => {
  instalarProtocoloApp();
    registrarPermissoesNegadasPorPadrao();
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

    // Todo canal IPC passa pelo canal protegido (A159): remetente no
    // quadro principal da janela principal, na URL própria, e argumento
    // validado por esquema antes de qualquer efeito.
    ipcMain.handle('estado:carregar', canalProtegido(
      {
        urlPropria, senderEsperado, esquema: esquemaSemArgumentos,
        recusa: { estado: null, corrompido: false, ancoraOk: false },
      },
      () => {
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
      },
    ));

    ipcMain.handle('estado:salvar', canalProtegido(
      {
        urlPropria, senderEsperado,
        esquema: esquemaDeUmArgumento<Estado>(estadoSchema), recusa: false,
      },
      (_evento, estado) => {
      const conteudo = JSON.stringify(estado);
      if (conteudo.length > LIMITE_ESTADO_BYTES) return false;
      // Trilha truncada/recomputada contra a âncora assinada: recusa.
      const ancoraAnterior = lerAncora();
      if (ancoraAnterior
        && !verificarTrilha(estado.auditoria, ancoraAnterior).integra) {
        return false;
      }
      try {
        gravarAtomico(caminhoEstado(), conteudo);
        const ancora = criarAncora(estado.auditoria);
        gravarAtomico(caminhoAncora(), JSON.stringify({
          ...ancora, hmac: assinarAncora(ancora.total, ancora.hashCabeca),
        }));
        return true;
      } catch {
        return false;
      }
      },
    ));

    ipcMain.handle('app:info', canalProtegido(
      {
        urlPropria, senderEsperado, esquema: esquemaSemArgumentos,
        recusa: { version: '', platform: '' },
      },
      () => ({ version: app.getVersion(), platform: process.platform }),
    ));

    criarJanela();
    verificarAtualizacoes();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) criarJanela();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
