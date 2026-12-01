import { useEffect, useRef } from 'react'
import { LayoutDashboard, Lock, Settings, TrendingUp, Download } from 'lucide-react'
import { METALS, METAL_META } from '@shared/types'
import { useApp } from '../store'
import { displayMetalPrice } from '../lib/derive'
import { errorText, formatMoney, formatPercent } from '../lib/format'
import { useI18n } from '../lib/useI18n'
import { Logo } from './Logo'
import { MetalBadge } from './MetalBadge'

const NAV = [
  { id: 'portfolio' as const, labelKey: 'nav.portfolio', icon: LayoutDashboard },
  { id: 'history' as const, labelKey: 'nav.history', icon: TrendingUp },
  { id: 'settings' as const, labelKey: 'nav.settings', icon: Settings }
]

export function Sidebar(): React.JSX.Element {
  const page = useApp((state) => state.page)
  const setPage = useApp((state) => state.setPage)
  const data = useApp((state) => state.data)
  const market = useApp((state) => state.market)
  const saveState = useApp((state) => state.saveState)
  const lock = useApp((state) => state.lock)
  const pushToast = useApp((state) => state.pushToast)
  const update = useApp((state) => state.update)
  const { t } = useI18n()

  const theme = data?.settings.theme ?? 'dark'
  const currency = data?.settings.currency ?? 'EUR'
  const saveLabel =
    saveState === 'saving'
      ? t('common.saving')
      : saveState === 'error'
        ? t('nav.saveError')
        : saveState === 'saved'
          ? t('common.saved')
          : t('common.ready')
  const updateVersion =
    data &&
    update.result?.updateAvailable &&
    update.result.feedUrl === data.settings.updateFeedUrl.trim()
      ? update.result.latestVersion
      : undefined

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
        <span className="sidebar-tag">{t('nav.portfolio')}</span>
      </div>

      <nav className="sidebar-nav" aria-label={t('nav.portfolio')}>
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
              <span>{t(item.labelKey)}</span>
            </button>
          )
        })}
      </nav>

      <div className="sidebar-market">
        <div className="sidebar-heading">
          <span>{t('nav.spotPrices')}</span>
          <span className="live-dot" title={t('nav.spotPrices')} />
        </div>
        <div className="ticker-list">
          {METALS.map((metal) => {
            const quote = market.quotes[metal]
            const display = displayMetalPrice(quote, currency, market.fx)
            return (
              <div className="ticker" key={metal}>
                <MetalBadge metal={metal} size={26} />
                <div className="ticker-copy">
                  <strong>{t(`metal.${metal}`)}</strong>
                  <span>
                    {formatMoney(display?.perGram, currency, { maximumFractionDigits: 2 })} /{' '}
                    {t('common.gram')}
                  </span>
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
        {updateVersion && (
          <button
            type="button"
            className="sidebar-update"
            onClick={() => setPage('settings')}
            title={t('updates.available', { version: updateVersion })}
          >
            <Download size={14} />
            <span>{t('nav.updateAvailable', { version: updateVersion })}</span>
          </button>
        )}
        <div className={`save-indicator ${saveState}`}>
          <span className="save-dot" />
          <span>{saveLabel}</span>
          {theme === 'system' && <span className="system-tag">{t('theme.system')}</span>}
        </div>
        <button type="button" className="lock-button" onClick={() => void handleLock()}>
          <Lock size={16} />
          {t('nav.lock')}
        </button>
        <div className="sidebar-meta">value v1.0.1 · {t('common.local')}</div>
      </div>
    </aside>
  )
}
