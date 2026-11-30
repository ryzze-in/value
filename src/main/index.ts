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
  const data = process.env.VALUE_DEMO_EMPTY === '1' ? createEmptyData() : createSampleData()
  const language = process.env.VALUE_DEMO_LANGUAGE
  if (language === 'en' || language === 'es' || language === 'fr' || language === 'de') {
    data.settings.language = language
  }
  const range = process.env.VALUE_DEMO_RANGE
  if (range === '1M' || range === '3M' || range === '6M' || range === '1Y' || range === '5Y' || range === 'MAX') {
    data.settings.overviewRange = range
  }
  const metals = process.env.VALUE_DEMO_METALS
  if (metals) {
    const visible = metals
      .split(',')
      .filter((metal) => metal === 'gold' || metal === 'silver' || metal === 'platinum')
    if (visible.length > 0) data.settings.visibleMetals = visible
  }
  const updateUrl = process.env.VALUE_DEMO_UPDATE_URL
  if (updateUrl) data.settings.updateFeedUrl = updateUrl
  const updateHours = Number(process.env.VALUE_DEMO_UPDATE_HOURS)
  if (Number.isFinite(updateHours) && updateHours >= 0 && updateHours <= 8760) {
    data.settings.updateCheckHours = updateHours
  }
  await createVaultSession(demoPath, 'demo-password', data)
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
      if (
        !app.isPackaged &&
        (process.env.VALUE_DEMO_ACTION === 'add-holding-catalog' ||
          process.env.VALUE_DEMO_ACTION === 'add-holding-search')
      ) {
        await window.webContents.executeJavaScript(
          `document.querySelector('.page-actions .button.primary')?.click()`
        )
        await new Promise((resolve) => setTimeout(resolve, 700))
        await window.webContents.executeJavaScript(`
          (() => {
            const input = document.querySelector('.catalog-input-wrap input');
            if (!input) return;
            input.focus();
            const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
            setter.call(input, 'Maple Leaf');
            input.dispatchEvent(new Event('input', { bubbles: true }));
          })()
        `)
        await new Promise((resolve) => setTimeout(resolve, 500))
        if (process.env.VALUE_DEMO_ACTION === 'add-holding-catalog') {
          await window.webContents.executeJavaScript(
            `document.querySelector('.catalog-option')?.click()`
          )
          await new Promise((resolve) => setTimeout(resolve, 1800))
        } else {
          await new Promise((resolve) => setTimeout(resolve, 1800))
        }
      }
      if (!app.isPackaged && process.env.VALUE_DEMO_ACTION === 'sell-position') {
        await window.webContents.executeJavaScript(
          `document.querySelector('.page-actions .button.primary')?.click()`
        )
        await new Promise((resolve) => setTimeout(resolve, 600))
        await window.webContents.executeJavaScript(
          `document.querySelectorAll('.transaction-toggle .segmented button')[1]?.click()`
        )
        await new Promise((resolve) => setTimeout(resolve, 700))
        await window.webContents.executeJavaScript(`
          (() => {
            const select = document.querySelector('#sale-position');
            if (!select || select.options.length < 2) return;
            select.value = select.options[1].value;
            select.dispatchEvent(new Event('change', { bubbles: true }));
          })()
        `)
        await new Promise((resolve) => setTimeout(resolve, 2000))
      }
      if (!app.isPackaged && process.env.VALUE_DEMO_ACTION === 'sell-submit') {
        await window.webContents.executeJavaScript(
          `document.querySelector('.page-actions .button.primary')?.click()`
        )
        await new Promise((resolve) => setTimeout(resolve, 600))
        await window.webContents.executeJavaScript(
          `document.querySelectorAll('.transaction-toggle .segmented button')[1]?.click()`
        )
        await new Promise((resolve) => setTimeout(resolve, 700))
        await window.webContents.executeJavaScript(`
          (() => {
            const select = document.querySelector('#sale-position');
            if (!select || select.options.length < 2) return;
            select.value = select.options[1].value;
            select.dispatchEvent(new Event('change', { bubbles: true }));
          })()
        `)
        await new Promise((resolve) => setTimeout(resolve, 2000))
        await window.webContents.executeJavaScript(
          `document.querySelector('.modal-actions .button.primary')?.click()`
        )
        await new Promise((resolve) => setTimeout(resolve, 1500))
        await window.webContents.executeJavaScript(
          `document.querySelector('.app-main').scrollTop = 980`
        )
        await new Promise((resolve) => setTimeout(resolve, 600))
      }
      if (!app.isPackaged && process.env.VALUE_DEMO_ACTION === 'add-source') {
        await window.webContents.executeJavaScript(
          `document.querySelector('.sources-card .button.primary')?.click()`
        )
        await new Promise((resolve) => setTimeout(resolve, 900))
      }
      if (!app.isPackaged && process.env.VALUE_DEMO_ACTION === 'check-updates') {
        await window.webContents.executeJavaScript(
          `document.querySelector('.update-check-button')?.click()`
        )
        await new Promise((resolve) => setTimeout(resolve, 1800))
      }
      if (!app.isPackaged && process.env.VALUE_DEMO_ACTION === 'password') {
        await window.webContents.executeJavaScript(
          `document.querySelector('.button-row .button.secondary.small')?.click()`
        )
        await new Promise((resolve) => setTimeout(resolve, 700))
      }
      if (!app.isPackaged && process.env.VALUE_DEMO_ACTION === 'lock') {
        await window.webContents.executeJavaScript(
          `document.querySelector('.lock-button')?.click()`
        )
        await new Promise((resolve) => setTimeout(resolve, 900))
      }
      if (!app.isPackaged && process.env.VALUE_DEMO_ACTION === 'lock-language') {
        await window.webContents.executeJavaScript(
          `document.querySelector('.lock-button')?.click()`
        )
        await new Promise((resolve) => setTimeout(resolve, 900))
        const target = process.env.VALUE_DEMO_AUTH_LANGUAGE ?? 'en'
        const index = ['de', 'en', 'es', 'fr'].indexOf(target)
        if (index >= 0) {
          await window.webContents.executeJavaScript(
            `document.querySelectorAll('.auth-language-switch button')[${index}]?.click()`
          )
          await new Promise((resolve) => setTimeout(resolve, 700))
        }
      }
      if (!app.isPackaged && process.env.VALUE_DEMO_THEME) {
        await window.webContents.executeJavaScript(
          `document.documentElement.dataset.theme = ${JSON.stringify(process.env.VALUE_DEMO_THEME)}`
        )
        await new Promise((resolve) => setTimeout(resolve, 300))
      }
      if (!app.isPackaged && process.env.VALUE_DEMO_SCROLL === 'holdings') {
        await window.webContents.executeJavaScript(
          `document.querySelector('.app-main').scrollTop = 760`
        )
        await new Promise((resolve) => setTimeout(resolve, 500))
      }
      if (!app.isPackaged && process.env.VALUE_DEMO_SCROLL === 'updates') {
        await window.webContents.executeJavaScript(
          `document.querySelector('.app-main').scrollTop = 99999`
        )
        await new Promise((resolve) => setTimeout(resolve, 500))
      }
      if (!app.isPackaged) {
        window.webContents.sendInputEvent({ type: 'mouseMove', x: 4, y: 4 })
        await new Promise((resolve) => setTimeout(resolve, 250))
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
