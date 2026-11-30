import { useEffect, useRef } from 'react'
import { useApp } from './store'
import { AuthScreen } from './components/AuthScreen'
import { Sidebar } from './components/Sidebar'
import { Toasts } from './components/Toasts'
import { Logo } from './components/Logo'
import { PortfolioPage } from './pages/PortfolioPage'
import { HistoryPage } from './pages/HistoryPage'
import { SettingsPage } from './pages/SettingsPage'
import { applyTheme } from './lib/theme'
import { setLanguage, translate } from './lib/i18n'

export default function App(): React.JSX.Element {
  const boot = useApp((state) => state.boot)
  const locked = useApp((state) => state.locked)
  const data = useApp((state) => state.data)
  const page = useApp((state) => state.page)
  const start = useApp((state) => state.start)
  const refreshQuotes = useApp((state) => state.refreshQuotes)
  const maybeCheckForUpdates = useApp((state) => state.maybeCheckForUpdates)
  const started = useRef(false)
  const language = useApp((state) => state.data?.settings.language ?? state.language)
  const hasData = Boolean(data)

  useEffect(() => {
    if (started.current) return
    started.current = true
    void start()
  }, [start])

  useEffect(() => {
    setLanguage(language)
    document.title = `value – ${translate(language, 'app.tagline')}`
  }, [language])

  useEffect(() => {
    if (locked || !hasData) return
    const timer = window.setInterval(() => {
      void maybeCheckForUpdates()
    }, 60 * 60 * 1000)
    return () => window.clearInterval(timer)
  }, [hasData, locked, maybeCheckForUpdates])

  const theme = data?.settings.theme ?? 'dark'
  useEffect(() => {
    applyTheme(theme)
    if (theme !== 'system') return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const handler = (): void => applyTheme('system')
    media.addEventListener('change', handler)
    return () => media.removeEventListener('change', handler)
  }, [theme])

  const refreshMinutes = data?.settings.refreshMinutes ?? 0
  useEffect(() => {
    if (!data || refreshMinutes <= 0) return
    const timer = setInterval(() => {
      void refreshQuotes()
    }, refreshMinutes * 60_000)
    return () => clearInterval(timer)
  }, [data, refreshMinutes, refreshQuotes])

  if (boot === 'loading') {
    return (
      <div className="splash">
        <div className="splash-glow" />
        <Logo size={54} wordmark />
        <div className="splash-loader">
          <span />
        </div>
        <p>{translate(language, 'splash.preparing')}</p>
      </div>
    )
  }

  if (locked || !data) {
    return (
      <>
        <AuthScreen />
        <Toasts />
      </>
    )
  }

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="app-main">
        {page === 'portfolio' && <PortfolioPage />}
        {page === 'history' && <HistoryPage />}
        {page === 'settings' && <SettingsPage />}
      </main>
      <Toasts />
    </div>
  )
}
