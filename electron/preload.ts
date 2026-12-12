// Chamada Segura — preload (contextBridge, baseline D2).
//
// A única ponte entre o renderer e o main: três funções nomeadas. O main
// revalida tudo com Zod; nenhum acesso a fs/require no renderer.

import { contextBridge, ipcRenderer } from 'electron';

const api = {
  carregarEstado: (): Promise<{ estado: unknown; corrompido: boolean; ancoraOk: boolean }> =>
    ipcRenderer.invoke('estado:carregar'),
  salvarEstado: (estado: unknown): Promise<boolean> => ipcRenderer.invoke('estado:salvar', estado),
  infoApp: (): Promise<{ version: string; platform: string }> => ipcRenderer.invoke('app:info'),
};

contextBridge.exposeInMainWorld('chamadaSegura', api);
