import {
  BrowserWindow,
  app,
  dialog,
  ipcMain,
  shell,
  type IpcMainInvokeEvent,
  type OpenDialogOptions,
  type SaveDialogOptions
} from 'electron'
import { join } from 'node:path'
import type {
  AppData,
  ChangePasswordArgs,
  CreateVaultArgs,
  FxRequestArgs,
  HistoryRequestArgs,
  Language,
  QuotesRequestArgs,
  RetailRequestArgs,
  SourceTestArgs,
  UnlockVaultArgs
} from '../shared/types'
import { addRecent, forgetRecent, recentVaults } from './app-state'
import { fetchFx, fetchHistory, fetchQuotes, fetchRetailQuotes, testSource } from './market'
import { checkForUpdates } from './updates'
import { appVersion } from './version'
import {
  changeVaultPassword,
  createVaultSession,
  getSessionInfo,
  lockVaultSession,
  saveVaultSession,
  unlockVaultSession
} from './vault'

function parentWindow(event: IpcMainInvokeEvent): BrowserWindow | null {
  return BrowserWindow.fromWebContents(event.sender)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const DIALOG_TEXTS: Record<
  Language,
  {
    saveTitle: string
    saveButton: string
    saveFilter: string
    openTitle: string
    openButton: string
    openFilter: string
    allFiles: string
  }
> = {
  de: {
    saveTitle: 'Neues value-Portfolio speichern',
    saveButton: 'Portfolio anlegen',
    saveFilter: 'value-Portfolio',
    openTitle: 'value-Portfolio öffnen',
    openButton: 'Öffnen',
    openFilter: 'value-Portfolio',
    allFiles: 'Alle Dateien'
  },
  en: {
    saveTitle: 'Save new value portfolio',
    saveButton: 'Create portfolio',
    saveFilter: 'value portfolio',
    openTitle: 'Open value portfolio',
    openButton: 'Open',
    openFilter: 'value portfolio',
    allFiles: 'All files'
  },
  es: {
    saveTitle: 'Guardar nueva cartera de value',
    saveButton: 'Crear cartera',
    saveFilter: 'Cartera de value',
    openTitle: 'Abrir cartera de value',
    openButton: 'Abrir',
    openFilter: 'Cartera de value',
    allFiles: 'Todos los archivos'
  },
  fr: {
    saveTitle: 'Enregistrer le nouveau portefeuille value',
    saveButton: 'Créer le portefeuille',
    saveFilter: 'Portefeuille value',
    openTitle: 'Ouvrir le portefeuille value',
    openButton: 'Ouvrir',
    openFilter: 'Portefeuille value',
    allFiles: 'Tous les fichiers'
  }
}

function dialogTexts(language: unknown): (typeof DIALOG_TEXTS)[Language] {
  return language === 'en' || language === 'es' || language === 'fr'
    ? DIALOG_TEXTS[language]
    : DIALOG_TEXTS.de
}

export function registerIpc(): void {
  ipcMain.handle('app:info', () => ({
    version: appVersion(),
    platform: process.platform
  }))

  ipcMain.handle('app:open-external', async (_event, url: unknown) => {
    if (typeof url !== 'string') throw new Error('Ungültige URL.')
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:') throw new Error('Nur HTTPS-Links sind erlaubt.')
    await shell.openExternal(parsed.toString())
  })

  ipcMain.handle('vault:choose-create-path', async (event, language: unknown) => {
    const window = parentWindow(event)
    const text = dialogTexts(language)
    const options: SaveDialogOptions = {
      title: text.saveTitle,
      defaultPath: join(app.getPath('documents'), 'value-portfolio.value'),
      buttonLabel: text.saveButton,
      filters: [{ name: text.saveFilter, extensions: ['value'] }],
      properties: ['createDirectory', 'showOverwriteConfirmation']
    }
    const result = window
      ? await dialog.showSaveDialog(window, options)
      : await dialog.showSaveDialog(options)
    return result.canceled ? null : result.filePath ?? null
  })

  ipcMain.handle('vault:choose-open-path', async (event, language: unknown) => {
    const window = parentWindow(event)
    const text = dialogTexts(language)
    const options: OpenDialogOptions = {
      title: text.openTitle,
      buttonLabel: text.openButton,
      properties: ['openFile'],
      filters: [
        { name: text.openFilter, extensions: ['value'] },
        { name: text.allFiles, extensions: ['*'] }
      ]
    }
    const result = window
      ? await dialog.showOpenDialog(window, options)
      : await dialog.showOpenDialog(options)
    return result.canceled ? null : result.filePaths[0] ?? null
  })

  ipcMain.handle('vault:recent', async () => recentVaults())

  ipcMain.handle('vault:forget', async (_event, path: unknown) => {
    if (typeof path !== 'string') throw new Error('Ungültiger Pfad.')
    await forgetRecent(path)
  })

  ipcMain.handle('vault:create', async (_event, args: unknown) => {
    if (!isRecord(args)) throw new Error('Ungültige Anfrage.')
    const { path, password, data } = args as unknown as CreateVaultArgs
    if (typeof path !== 'string' || typeof password !== 'string') {
      throw new Error('Pfad oder Passwort fehlt.')
    }
    const result = await createVaultSession(path, password, data)
    await addRecent(result.path)
    return result
  })

  ipcMain.handle('vault:unlock', async (_event, args: unknown) => {
    if (!isRecord(args)) throw new Error('Ungültige Anfrage.')
    const { path, password } = args as unknown as UnlockVaultArgs
    if (typeof path !== 'string' || typeof password !== 'string') {
      throw new Error('Pfad oder Passwort fehlt.')
    }
    const result = await unlockVaultSession(path, password)
    await addRecent(result.path)
    return result
  })

  ipcMain.handle('vault:session', async () => getSessionInfo())

  ipcMain.handle('vault:save', async (_event, data: unknown) => {
    if (!isRecord(data)) throw new Error('Ungültige Portfoliodaten.')
    return saveVaultSession(data as unknown as AppData)
  })

  ipcMain.handle('vault:lock', async () => {
    lockVaultSession()
  })

  ipcMain.handle('vault:change-password', async (_event, args: unknown) => {
    if (!isRecord(args)) throw new Error('Ungültige Anfrage.')
    const { currentPassword, newPassword, data } = args as unknown as ChangePasswordArgs
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
      throw new Error('Passwort fehlt.')
    }
    await changeVaultPassword(currentPassword, newPassword, data)
  })

  ipcMain.handle('market:quotes', async (_event, args: unknown) => {
    if (!isRecord(args)) throw new Error('Ungültige Anfrage.')
    return fetchQuotes(args as unknown as QuotesRequestArgs)
  })

  ipcMain.handle('market:history', async (_event, args: unknown) => {
    if (!isRecord(args)) throw new Error('Ungültige Anfrage.')
    return fetchHistory(args as unknown as HistoryRequestArgs)
  })

  ipcMain.handle('market:fx', async (_event, args: unknown) => {
    if (!isRecord(args)) throw new Error('Ungültige Anfrage.')
    return fetchFx(args as unknown as FxRequestArgs)
  })

  ipcMain.handle('retail:quotes', async (_event, args: unknown) => {
    if (!isRecord(args)) throw new Error('Ungültige Anfrage.')
    return fetchRetailQuotes(args as unknown as RetailRequestArgs)
  })

  ipcMain.handle('sources:test', async (_event, args: unknown) => {
    if (!isRecord(args)) throw new Error('Ungültige Anfrage.')
    return testSource(args as unknown as SourceTestArgs)
  })

  ipcMain.handle('updates:check', async (_event, feedUrl: unknown) => {
    if (typeof feedUrl !== 'string') throw new Error('Ungültige Update-URL.')
    return checkForUpdates(feedUrl)
  })
}
