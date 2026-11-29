import { useEffect, useRef } from 'react'
import { LayoutDashboard, Lock, Settings, TrendingUp } from 'lucide-react'
import { METALS, METAL_META } from '@shared/types'
import { useApp } from '../store'
import { displayMetalPrice } from '../lib/derive'
import { errorText, formatMoney, formatPercent } from '../lib/format'
import { Logo } from './Logo'
import { MetalBadge } from './MetalBadge'

const NAV = [
  { id: 'portfolio' as const, label: 'Portfolio', icon: LayoutDashboard },
  { id: 'history' as const, label: 'Wertverlauf', icon: TrendingUp },
  { id: 'settings' as const, label: 'Einstellungen', icon: Settings }
]

export function Sidebar(): React.JSX.Element {
  const page = useApp((state) => state.page)
  const setPage = useApp((state) => state.setPage)
  const data = useApp((state) => state.data)
  const market = useApp((state) => state.market)
  const saveState = useApp((state) => state.saveState)
  const lock = useApp((state) => state.lock)
  const pushToast = useApp((state) => state.pushToast)

  const theme = data?.settings.theme ?? 'dark'
  const currency = data?.settings.currency ?? 'EUR'
  const saveLabel =
    saveState === 'saving'
      ? 'Speichert…'
      : saveState === 'error'
        ? 'Speicherfehler'
        : saveState === 'saved'
          ? 'Gespeichert'
          : 'Bereit'

  async function handleLock(): Promise<void> {
    try {
      await lock()
    } catch (error) {
      pushToast(errorText(error), 'error')
    }
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <Logo size={34} wordmark />
        <span className="sidebar-tag">Portfolio</span>
      </div>

      <nav className="sidebar-nav" aria-label="Hauptnavigation">
        {NAV.map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${page === item.id ? 'active' : ''}`}
              onClick={() => setPage(item.id)}
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </button>
          )
        })}
      </nav>

      <div className="sidebar-market">
        <div className="sidebar-heading">
          <span>Spotpreise</span>
          <span className="live-dot" title="Kurse werden regelmäßig aktualisiert" />
        </div>
        <div className="ticker-list">
          {METALS.map((metal) => {
            const quote = market.quotes[metal]
            const display = displayMetalPrice(quote, currency, market.fx)
            return (
              <div className="ticker" key={metal}>
                <MetalBadge metal={metal} size={26} />
                <div className="ticker-copy">
                  <strong>{METAL_META[metal].label}</strong>
                  <span>{formatMoney(display?.perGram, currency, { maximumFractionDigits: 2 })} / g</span>
                </div>
                <span
                  className={`ticker-change ${
                    display?.changePct === undefined
                      ? 'flat'
                      : display.changePct >= 0
                        ? 'positive'
                        : 'negative'
                  }`}
                >
                  {formatPercent(display?.changePct, { sign: true })}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      <div className="sidebar-footer">
        <div className={`save-indicator ${saveState}`}>
          <span className="save-dot" />
          <span>{saveLabel}</span>
          {theme === 'system' && <span className="system-tag">Auto</span>}
        </div>
        <button type="button" className="lock-button" onClick={() => void handleLock()}>
          <Lock size={16} />
          Sperren
        </button>
        <div className="sidebar-meta">value v0.1 · lokal</div>
      </div>
    </aside>
  )
}
