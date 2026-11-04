import { contextBridge, ipcRenderer } from 'electron';
import { api } from '@shared/ipc';

const allowed = new Set<string>(Object.keys(api));
contextBridge.exposeInMainWorld('api', {
  invoke: (channel: string, payload?: unknown) =>
    allowed.has(channel)
      ? ipcRenderer.invoke(channel, payload)
      : Promise.reject(new Error(`Kanal tidak diizinkan: ${channel}`))
});
