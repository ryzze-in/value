import { contextBridge, ipcRenderer } from 'electron'
import type { ValueApi } from '../shared/ipc'

const api: ValueApi = {
  app: {
    info: () => ipcRenderer.invoke('app:info'),
    openExternal: (url) => ipcRenderer.invoke('app:open-external', url)
  },
  vault: {
    chooseCreatePath: (language) => ipcRenderer.invoke('vault:choose-create-path', language),
    chooseOpenPath: (language) => ipcRenderer.invoke('vault:choose-open-path', language),
    recent: () => ipcRenderer.invoke('vault:recent'),
    forget: (path) => ipcRenderer.invoke('vault:forget', path),
    create: (args) => ipcRenderer.invoke('vault:create', args),
    unlock: (args) => ipcRenderer.invoke('vault:unlock', args),
    session: () => ipcRenderer.invoke('vault:session'),
    save: (data) => ipcRenderer.invoke('vault:save', data),
    lock: () => ipcRenderer.invoke('vault:lock'),
    changePassword: (args) => ipcRenderer.invoke('vault:change-password', args)
  },
  market: {
    quotes: (args) => ipcRenderer.invoke('market:quotes', args),
    history: (args) => ipcRenderer.invoke('market:history', args),
    fx: (args) => ipcRenderer.invoke('market:fx', args)
  },
  retail: {
    quotes: (args) => ipcRenderer.invoke('retail:quotes', args)
  },
  sources: {
    test: (args) => ipcRenderer.invoke('sources:test', args)
  },
  updates: {
    check: (feedUrl) => ipcRenderer.invoke('updates:check', feedUrl)
  }
}

contextBridge.exposeInMainWorld('api', api)
