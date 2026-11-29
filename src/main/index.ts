import { BrowserWindow, Menu, app, shell } from 'electron'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { createEmptyData, createSampleData } from '../shared/defaults'
import { loadAppState } from './app-state'
import { registerIpc } from './ipc'
import { createVaultSession } from './vault'

const isDev = !app.isPackaged
let mainWindow: BrowserWindow | null = null

function createWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 980,
    minHeight: 680,
    show: false,
    backgroundColor: '#0a0c10',
    title: 'value',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false
    }
  })

  window.once('ready-to-show', () => {
    window.show()
  })

  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url)
    return { action: 'deny' }
  })

  window.webContents.on('will-navigate', (event, url) => {
    const current = window.webContents.getURL()
    if (url !== current) event.preventDefault()
  })

  if (isDev && process.env.ELECTRON_RENDERER_URL) {
    void window.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void window.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return window
}

async function prepareDemoSession(): Promise<void> {
  if (app.isPackaged || process.env.VALUE_DEMO !== '1') return
  const demoPath = join(app.getPath('temp'), 'value-demo-portfolio.value')
  await rm(demoPath, { force: true })
  await createVaultSession(
    demoPath,
    'demo-password',
    process.env.VALUE_DEMO_EMPTY === '1' ? createEmptyData() : createSampleData()
  )
}

async function captureScreenshot(window: BrowserWindow): Promise<void> {
  const target = process.env.VALUE_SCREENSHOT
  if (!target) return
  setTimeout(async () => {
    try {
      const requestedPage = process.env.VALUE_DEMO_PAGE
      if (!app.isPackaged && requestedPage) {
        const index = requestedPage === 'history' ? 1 : requestedPage === 'settings' ? 2 : 0
        await window.webContents.executeJavaScript(
          `document.querySelectorAll('.nav-item')[${index}]?.click()`
        )
        await new Promise((resolve) => setTimeout(resolve, 1400))
      }
      if (!app.isPackaged && process.env.VALUE_DEMO_ACTION === 'add-holding') {
        await window.webContents.executeJavaScript(
          `document.querySelector('.page-actions .button.primary')?.click()`
        )
        await new Promise((resolve) => setTimeout(resolve, 900))
      }
      if (!app.isPackaged && process.env.VALUE_DEMO_ACTION === 'add-source') {
        await window.webContents.executeJavaScript(
          `document.querySelector('.sources-card .button.primary')?.click()`
        )
        await new Promise((resolve) => setTimeout(resolve, 900))
      }
      if (!app.isPackaged && process.env.VALUE_DEMO_THEME) {
        await window.webContents.executeJavaScript(
          `document.documentElement.dataset.theme = ${JSON.stringify(process.env.VALUE_DEMO_THEME)}`
        )
        await new Promise((resolve) => setTimeout(resolve, 300))
      }
      const image = await window.webContents.capturePage()
      await mkdir(dirname(target), { recursive: true }).catch(() => undefined)
      await writeFile(target, image.toPNG())
    } finally {
      app.quit()
    }
  }, 7000)
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.whenReady().then(async () => {
    app.setName('value')
    if (process.platform === 'win32') app.setAppUserModelId('in.ryzze.value')
    Menu.setApplicationMenu(null)
    await loadAppState()
    await prepareDemoSession()
    registerIpc()
    mainWindow = createWindow()
    await captureScreenshot(mainWindow)

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        mainWindow = createWindow()
      }
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
