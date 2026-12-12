// Chamada Segura — processo main do Electron.
//
// O estado (turmas, alunos, registros, auditoria) vive num único arquivo
// JSON na pasta de dados do usuário, gravado de forma atômica. O renderer
// nunca toca o disco: toda leitura/escrita passa por IPC com validação
// Zod aqui no main (baseline D2 — nunca se confia no renderer). Nenhuma
// requisição de rede é feita pelo app.

import { app, BrowserWindow, ipcMain, session, shell } from 'electron';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { estadoSchema } from '../src/lib/validate';

const LIMITE_ESTADO_BYTES = 64 * 1024 * 1024;

function caminhoEstado(): string {
  const dir = app.getPath('userData');
  mkdirSync(dir, { recursive: true });
  return join(dir, 'chamada-segura-estado.json');
}

function criarJanela(): void {
  const janela = new BrowserWindow({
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

  // Nunca navegar para fora nem abrir janela nova a partir do renderer.
  janela.webContents.on('will-navigate', (evento) => evento.preventDefault());
  janela.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://github.com/ManoelVictorD/chamada-segura')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  void janela.loadFile(join(__dirname, '..', '..', 'dist', 'index.html'));
}

app.whenReady().then(() => {
  // CSP também por header na sessão do desktop (defesa em profundidade;
  // a meta CSP do index.html continua valendo na demo web).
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

  ipcMain.handle('estado:carregar', () => {
    const caminho = caminhoEstado();
    if (!existsSync(caminho)) return null;
    try {
      const bruto = readFileSync(caminho, 'utf-8');
      if (bruto.length > LIMITE_ESTADO_BYTES) return null;
      const parsed = estadoSchema.safeParse(JSON.parse(bruto));
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  });

  ipcMain.handle('estado:salvar', (_evento, estado: unknown) => {
    const parsed = estadoSchema.safeParse(estado);
    if (!parsed.success) return false;
    const conteudo = JSON.stringify(parsed.data);
    if (conteudo.length > LIMITE_ESTADO_BYTES) return false;
    const caminho = caminhoEstado();
    const temporario = `${caminho}.tmp`;
    writeFileSync(temporario, conteudo, { encoding: 'utf-8', mode: 0o600 });
    renameSync(temporario, caminho); // escrita atômica: nunca arquivo pela metade
    return true;
  });

  ipcMain.handle('app:info', () => ({
    version: app.getVersion(),
    platform: process.platform,
  }));

  criarJanela();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) criarJanela();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
