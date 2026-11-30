import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Database,
  Download,
  Euro,
  ExternalLink,
  FlaskConical,
  FolderSync,
  Info,
  KeyRound,
  Loader2,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  XCircle
} from 'lucide-react'
import { getAdapter } from '@shared/sources/adapters'
import { metalListFromOption } from '@shared/sources/utils'
import {
  CURRENCIES,
  LANGUAGES,
  LANGUAGE_LABELS,
  METALS,
  THEMES,
  type Metal,
  type SourceConfig,
  type SourceTestResult
} from '@shared/types'
import { useApp } from '../store'
import { errorText, formatDateTime, formatMoney } from '../lib/format'
import { updateErrorText } from '../lib/updateMessages'
import { useI18n, type TranslateFn } from '../lib/useI18n'
import { DEFAULT_UPDATE_FEED_URL } from '@shared/update'
import { PageHeader } from '../components/PageHeader'
import { SourceModal } from '../components/SourceModal'
import { PasswordModal } from '../components/PasswordModal'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { MetalBadge } from '../components/MetalBadge'

const REFRESH_OPTIONS = [0, 5, 15, 30, 60]
const UPDATE_INTERVALS = [0, 12, 24, 72, 168] as const

function updateIntervalLabel(hours: number, t: TranslateFn): string {
  switch (hours) {
    case 0:
      return t('settings.updateOff')
    case 12:
      return t('settings.updateEvery12Hours')
    case 24:
      return t('settings.updateDaily')
    case 72:
      return t('settings.updateEvery3Days')
    case 168:
      return t('settings.updateWeekly')
    default:
      return t('settings.updateEveryHours', { hours })
  }
}
const BUILT_IN_IDS = new Set([
  'yahoo-finance',
  'gold-api',
  'goldprice-org',
  'stooq'
])

function sourceSummary(source: SourceConfig, t: TranslateFn): string {
  switch (source.adapter) {
    case 'yahoo':
      return [source.options.symbolGold, source.options.symbolSilver, source.options.symbolPlatinum]
        .filter(Boolean)
        .join(' · ')
    case 'gold-api':
      return source.options.baseUrl || 'api.gold-api.com'
    case 'stooq':
      return [source.options.symbolGold, source.options.symbolSilver, source.options.symbolPlatinum]
        .filter(Boolean)
        .join(' · ')
    case 'goldprice-org':
      return `data-asg.goldprice.org · ${t('metal.gold')} & ${t('metal.silver')}`
    default:
      return (
        source.options.currentUrl ||
        source.options.historyUrl ||
        t('source.descriptionFallback')
      )
  }
}

export function SettingsPage(): React.JSX.Element {
  const data = useApp((state) => state.data)
  const saveState = useApp((state) => state.saveState)
  const lastSavedAt = useApp((state) => state.lastSavedAt)
  const sessionPath = useApp((state) => state.sessionPath)
  const updateSettings = useApp((state) => state.updateSettings)
  const updateSource = useApp((state) => state.updateSource)
  const addSource = useApp((state) => state.addSource)
  const removeSource = useApp((state) => state.removeSource)
  const setSources = useApp((state) => state.setSources)
  const resetSources = useApp((state) => state.resetSources)
  const saveNow = useApp((state) => state.saveNow)
  const lock = useApp((state) => state.lock)
  const pushToast = useApp((state) => state.pushToast)
  const appVersion = useApp((state) => state.appVersion)
  const update = useApp((state) => state.update)
  const checkForUpdates = useApp((state) => state.checkForUpdates)
  const { t } = useI18n()

  const [info, setInfo] = useState<{ version: string; platform: string } | null>(null)
  const [sourceModal, setSourceModal] = useState<{ open: boolean; source?: SourceConfig }>({
    open: false
  })
  const [passwordOpen, setPasswordOpen] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const [deleteSource, setDeleteSource] = useState<SourceConfig | undefined>(undefined)
  const [testingId, setTestingId] = useState<string | null>(null)
  const [testResults, setTestResults] = useState<Record<string, SourceTestResult>>({})

  useEffect(() => {
    void window.api.app
      .info()
      .then(setInfo)
      .catch(() => undefined)
  }, [])

  const sources = useMemo(
    () => [...(data?.settings.sources ?? [])].sort((a, b) => a.priority - b.priority),
    [data?.settings.sources]
  )
  const nextPriority =
    sources.length > 0 ? Math.max(...sources.map((source) => source.priority)) + 10 : 10

  if (!data) return <></>

  const currentVersion = appVersion || info?.version || '–'
  const updateResult =
    update.result && update.result.feedUrl === data.settings.updateFeedUrl.trim()
      ? update.result
      : null
  const lastChecked = updateResult?.checkedAt
  const updateStatus = update.checking
    ? 'checking'
    : updateResult?.errorCode
      ? 'error'
      : updateResult?.updateAvailable
        ? 'available'
        : updateResult
          ? 'current'
          : 'idle'

  async function handleTest(source: SourceConfig): Promise<void> {
    setTestingId(source.id)
    try {
      const adapter = getAdapter(source.adapter)
      const allowed = metalListFromOption(source.options.metals)
      const metal =
        adapter.metals.find((entry) => !allowed || allowed.includes(entry)) ??
        adapter.metals[0] ??
        'gold'
      const result = await window.api.sources.test({ source, metal })
      setTestResults((current) => ({ ...current, [source.id]: result }))
    } catch (testError) {
      setTestResults((current) => ({
        ...current,
        [source.id]: { ok: false, message: errorText(testError) }
      }))
    } finally {
      setTestingId(null)
    }
  }

  function moveSource(index: number, direction: -1 | 1): void {
    const target = index + direction
    if (target < 0 || target >= sources.length) return
    const next = [...sources]
    const current = next[index]
    const other = next[target]
    if (!current || !other) return
    next[index] = other
    next[target] = current
    setSources(next)
  }

  async function handleSaveNow(): Promise<void> {
    await saveNow()
    if (useApp.getState().saveState === 'error') return
    pushToast(t('settings.saved'), 'success')
  }

  async function openLink(url: string): Promise<void> {
    try {
      await window.api.app.openExternal(url)
    } catch (linkError) {
      pushToast(errorText(linkError), 'error')
    }
  }

  function toggleMetal(metal: Metal): void {
    if (!data) return
    const active = data.settings.visibleMetals.includes(metal)
    if (active) {
      if (data.settings.visibleMetals.length === 1) {
        pushToast(t('settings.metalRequired'), 'info')
        return
      }
      updateSettings({ visibleMetals: data.settings.visibleMetals.filter((entry) => entry !== metal) })
    } else {
      updateSettings({
        visibleMetals: METALS.filter(
          (entry) => entry === metal || data.settings.visibleMetals.includes(entry)
        )
      })
    }
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow={t('settings.eyebrow')}
        title={t('settings.title')}
        subtitle={t('settings.subtitle')}
        actions={
          <button type="button" className="button secondary" onClick={() => void handleSaveNow()}>
            <Save size={16} className={saveState === 'saving' ? 'spin' : ''} />
            {t('settings.saveNow')}
          </button>
        }
      />

      <div className="settings-grid">
        <section className="settings-card">
          <div className="settings-card-head">
            <span className="settings-icon">
              <RefreshCw size={17} />
            </span>
            <div>
              <h2>{t('settings.displayTitle')}</h2>
              <p>{t('settings.displayText')}</p>
            </div>
          </div>

          <div className="field">
            <label htmlFor="settings-currency">{t('settings.currency')}</label>
            <select
              id="settings-currency"
              value={data.settings.currency}
              onChange={(event) =>
                updateSettings({ currency: event.target.value as typeof data.settings.currency })
              }
            >
              {CURRENCIES.map((currency) => (
                <option key={currency} value={currency}>
                  {t(`currency.${currency}`)}
                </option>
              ))}
            </select>
            <span className="field-hint">{t('settings.currencyHint')}</span>
          </div>

          <div className="field">
            <label>{t('settings.language')}</label>
            <div className="segmented full language-switch">
              {LANGUAGES.map((language) => (
                <button
                  key={language}
                  type="button"
                  className={data.settings.language === language ? 'active' : ''}
                  onClick={() => updateSettings({ language })}
                >
                  {LANGUAGE_LABELS[language]}
                </button>
              ))}
            </div>
            <span className="field-hint">{t('settings.languageHint')}</span>
          </div>

          <div className="field">
            <label>{t('settings.theme')}</label>
            <div className="segmented full">
              {THEMES.map((theme) => (
                <button
                  key={theme}
                  type="button"
                  className={data.settings.theme === theme ? 'active' : ''}
                  onClick={() => updateSettings({ theme })}
                >
                  {t(`theme.${theme}`)}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label>{t('settings.visibleMetals')}</label>
            <div className="metal-visibility">
              {METALS.map((metal) => {
                const active = data.settings.visibleMetals.includes(metal)
                return (
                  <button
                    key={metal}
                    type="button"
                    className={`metal-visibility-item ${active ? 'active' : ''}`}
                    onClick={() => toggleMetal(metal)}
                    aria-pressed={active}
                  >
                    <MetalBadge metal={metal} size={26} />
                    <span>{t(`metal.${metal}`)}</span>
                  </button>
                )
              })}
            </div>
            <span className="field-hint">{t('settings.visibleMetalsHint')}</span>
          </div>

          <div className="field">
            <label htmlFor="settings-refresh">{t('settings.refresh')}</label>
            <select
              id="settings-refresh"
              value={data.settings.refreshMinutes}
              onChange={(event) => updateSettings({ refreshMinutes: Number(event.target.value) })}
            >
              {REFRESH_OPTIONS.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes === 0
                    ? t('settings.refreshOff')
                    : t('settings.refreshEvery', { minutes })}
                </option>
              ))}
            </select>
            <span className="field-hint">{t('settings.refreshHint')}</span>
          </div>
        </section>

        <section className="settings-card">
          <div className="settings-card-head">
            <span className="settings-icon">
              <ShieldCheck size={17} />
            </span>
            <div>
              <h2>{t('settings.securityTitle')}</h2>
              <p>{t('settings.securityText')}</p>
            </div>
          </div>

          <div className="file-info">
            <span>{t('settings.file')}</span>
            <strong title={sessionPath ?? undefined}>
              {sessionPath?.split(/[\\/]/).pop() ?? '–'}
            </strong>
            <small title={sessionPath ?? undefined}>{sessionPath ?? '–'}</small>
          </div>

          <div className="info-grid">
            <div>
              <span>{t('settings.lastSaved')}</span>
              <strong>{lastSavedAt ? formatDateTime(lastSavedAt) : '–'}</strong>
            </div>
            <div>
              <span>{t('common.status')}</span>
              <strong>
                {saveState === 'saving'
                  ? t('common.saving')
                  : saveState === 'error'
                    ? t('common.error')
                    : t('common.saved')}
              </strong>
            </div>
          </div>

          <div className="button-row">
            <button type="button" className="button secondary small" onClick={() => setPasswordOpen(true)}>
              <KeyRound size={15} />
              {t('settings.changePassword')}
            </button>
            <button
              type="button"
              className="button secondary small"
              onClick={() => {
                void lock().catch((lockError) => pushToast(errorText(lockError), 'error'))
              }}
            >
              <Lock size={15} />
              {t('settings.lock')}
            </button>
          </div>

          <div className="inline-note">
            <FolderSync size={15} />
            <span>{t('settings.syncNote')}</span>
          </div>
        </section>
      </div>

      <section className="settings-card sources-card">
        <div className="settings-card-head with-actions">
          <span className="settings-icon">
            <Database size={17} />
          </span>
          <div className="grow">
            <h2>{t('settings.sourcesTitle')}</h2>
            <p>{t('settings.sourcesText')}</p>
          </div>
          <button
            type="button"
            className="button primary small"
            onClick={() => setSourceModal({ open: true })}
          >
            <Plus size={15} />
            {t('settings.addSource')}
          </button>
        </div>

        <div className="retail-setting">
          <span className="settings-icon small-icon">
            <Euro size={15} />
          </span>
          <div className="grow">
            <strong>{t('settings.retailTitle')}</strong>
            <span>{t('settings.retailText')}</span>
          </div>
          <label className="switch" title={t('settings.retailToggle')}>
            <input
              type="checkbox"
              checked={data.settings.retailEnabled}
              onChange={(event) =>
                updateSettings({ retailEnabled: event.target.checked })
              }
            />
            <span />
          </label>
        </div>

        <div className="source-list">
          {sources.map((source, index) => {
            const adapter = getAdapter(source.adapter)
            const adapterKey = `adapter.${adapter.id}.name`
            const translatedAdapter = t(adapterKey)
            const adapterName = translatedAdapter === adapterKey ? adapter.name : translatedAdapter
            const result = testResults[source.id]
            return (
              <div className={`source-row ${source.enabled ? '' : 'disabled'}`} key={source.id}>
                <div className="source-order">
                  <button
                    type="button"
                    className="icon-button subtle"
                    disabled={index === 0}
                    onClick={() => moveSource(index, -1)}
                    title={t('settings.sourceOrderUp')}
                    aria-label={t('settings.sourceOrderUp')}
                  >
                    <ArrowUp size={14} />
                  </button>
                  <span>{index + 1}</span>
                  <button
                    type="button"
                    className="icon-button subtle"
                    disabled={index === sources.length - 1}
                    onClick={() => moveSource(index, 1)}
                    title={t('settings.sourceOrderDown')}
                    aria-label={t('settings.sourceOrderDown')}
                  >
                    <ArrowDown size={14} />
                  </button>
                </div>

                <div className="source-main">
                  <div className="source-title">
                    <strong>{source.name}</strong>
                    {adapterName !== source.name && (
                      <span className="source-adapter">{adapterName}</span>
                    )}
                    {BUILT_IN_IDS.has(source.id) ? null : (
                      <span className="source-custom">{t('settings.sourceCustom')}</span>
                    )}
                  </div>
                  <span className="source-summary">{sourceSummary(source, t)}</span>
                  <div className="source-badges">
                    {adapter.supportsCurrent && <span>{t('settings.spotBadge')}</span>}
                    {adapter.supportsHistory && <span>{t('settings.historyBadge')}</span>}
                    <span>
                      {adapter.metals
                        .map((metal) =>
                          metal === 'gold' ? 'Au' : metal === 'silver' ? 'Ag' : 'Pt'
                        )
                        .join(' · ')}
                    </span>
                  </div>
                  {result && (
                    <div className={`source-test-result inline ${result.ok ? 'ok' : 'fail'}`}>
                      {result.ok ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                      <span>
                        {result.ok ? t('source.testOk') : result.message}
                        {result.priceUsdOz !== undefined
                          ? ` · ${formatMoney(result.priceUsdOz, 'USD')} / oz`
                          : ''}
                      </span>
                    </div>
                  )}
                </div>

                <label
                  className="switch source-switch"
                  title={source.enabled ? t('common.inactive') : t('common.active')}
                >
                  <input
                    type="checkbox"
                    checked={source.enabled}
                    onChange={(event) =>
                      updateSource(source.id, { enabled: event.target.checked })
                    }
                  />
                  <span />
                </label>

                <div className="source-actions">
                  <button
                    type="button"
                    className="icon-button subtle"
                    title={t('settings.testSource')}
                    onClick={() => void handleTest(source)}
                    disabled={testingId === source.id}
                  >
                    {testingId === source.id ? (
                      <Loader2 size={15} className="spin" />
                    ) : (
                      <FlaskConical size={15} />
                    )}
                  </button>
                  <button
                    type="button"
                    className="icon-button subtle"
                    title={t('settings.editSource')}
                    onClick={() => setSourceModal({ open: true, source })}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-button subtle danger-hover"
                    title={t('settings.deleteSource')}
                    onClick={() => setDeleteSource(source)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            )
          })}
          {sources.length === 0 && (
            <div className="source-empty">
              <AlertTriangle size={17} />
              <span>{t('settings.sourceEmpty')}</span>
            </div>
          )}
        </div>

        <div className="sources-footer">
          <span>
            <Info size={14} />
            {t('settings.sourcesFooter')}
          </span>
          <button type="button" className="link-button" onClick={() => setResetOpen(true)}>
            <RotateCcw size={13} />
            {t('settings.resetSources')}
          </button>
        </div>
      </section>

      <section className="settings-card updates-card">
        <div className="settings-card-head with-actions">
          <span className="settings-icon">
            <Download size={17} />
          </span>
          <div className="grow">
            <h2>{t('settings.updatesTitle')}</h2>
            <p>{t('settings.updatesText')}</p>
          </div>
          <button
            type="button"
            className="button primary small update-check-button"
            onClick={() => void checkForUpdates(true)}
            disabled={update.checking}
          >
            <RefreshCw size={15} className={update.checking ? 'spin' : ''} />
            {update.checking ? t('settings.checkingUpdates') : t('settings.checkNow')}
          </button>
        </div>

        <div className="update-grid">
          <div className="field">
            <label htmlFor="settings-update-frequency">{t('settings.updateFrequency')}</label>
            <select
              id="settings-update-frequency"
              value={data.settings.updateCheckHours}
              onChange={(event) =>
                updateSettings({ updateCheckHours: Number(event.target.value) })
              }
            >
              {UPDATE_INTERVALS.map((hours) => (
                <option key={hours} value={hours}>
                  {updateIntervalLabel(hours, t)}
                </option>
              ))}
            </select>
            <span className="field-hint">{t('settings.updateFrequencyHint')}</span>
          </div>

          <div className="field">
            <label htmlFor="settings-update-feed">{t('settings.updateFeed')}</label>
            <input
              id="settings-update-feed"
              value={data.settings.updateFeedUrl}
              onChange={(event) => updateSettings({ updateFeedUrl: event.target.value })}
              placeholder={DEFAULT_UPDATE_FEED_URL}
              spellCheck={false}
            />
            <span className="field-hint">{t('settings.updateFeedHint')}</span>
          </div>
        </div>

        <div className={`update-status ${updateStatus}`}>
          <span className="update-status-icon">
            {update.checking ? (
              <Loader2 size={18} className="spin" />
            ) : updateStatus === 'error' ? (
              <AlertTriangle size={18} />
            ) : updateStatus === 'available' ? (
              <Download size={18} />
            ) : (
              <CheckCircle2 size={18} />
            )}
          </span>
          <div className="update-status-copy">
            <strong>
              {update.checking
                ? t('updates.checking')
                : updateStatus === 'error'
                  ? t('updates.checkFailed')
                  : updateStatus === 'available'
                    ? t('updates.available', {
                        version: updateResult?.latestVersion ?? '–'
                      })
                    : updateStatus === 'current'
                      ? t('updates.upToDate')
                      : t('updates.notChecked')}
            </strong>
            <span>
              {update.checking
                ? t('updates.checkingHint')
                : updateStatus === 'error' && updateResult
                  ? updateErrorText(updateResult, t)
                  : updateStatus === 'available'
                    ? t('updates.availableHint')
                    : updateStatus === 'current'
                      ? t('updates.upToDateHint')
                      : t('updates.notCheckedHint')}
            </span>
          </div>
          <div className="update-status-meta">
            <span>{t('updates.currentVersion', { version: currentVersion })}</span>
            {updateResult?.latestVersion && (
              <span>{t('updates.latestVersion', { version: updateResult.latestVersion })}</span>
            )}
            <span>
              {lastChecked
                ? t('updates.lastChecked', { date: formatDateTime(lastChecked) })
                : t('updates.neverChecked')}
            </span>
            {data.settings.updateCheckHours === 0 && (
              <span className="update-auto-off">{t('updates.autoDisabled')}</span>
            )}
          </div>
          {updateResult?.updateAvailable && updateResult.downloadUrl && (
            <button
              type="button"
              className="button secondary small update-download-button"
              onClick={() => {
                if (updateResult.downloadUrl) void openLink(updateResult.downloadUrl)
              }}
            >
              <ExternalLink size={15} />
              {t('updates.openDownload')}
            </button>
          )}
        </div>
      </section>

      <section className="settings-card about-card">
        <div className="settings-card-head">
          <span className="settings-icon">
            <Info size={17} />
          </span>
          <div>
            <h2>{t('settings.aboutTitle')}</h2>
            <p>
              {t('settings.aboutText', {
                version: info?.version ?? '0.6.0',
                platform: info?.platform ?? '–'
              })}
            </p>
          </div>
        </div>

        <div className="about-grid">
          <div>
            <h3>{t('settings.howItWorks')}</h3>
            <p>{t('settings.howItWorksText1')}</p>
            <p>{t('settings.howItWorksText2')}</p>
          </div>
          <div>
            <h3>{t('settings.dataSources')}</h3>
            <ul className="link-list">
              <li>
                <button type="button" onClick={() => void openLink('https://finance.yahoo.com/commodities')}>
                  Yahoo Finance <ExternalLink size={13} />
                </button>
                <span>{t('settings.yahooDesc')}</span>
              </li>
              <li>
                <button type="button" onClick={() => void openLink('https://gold-api.com')}>
                  Gold-API.com <ExternalLink size={13} />
                </button>
                <span>{t('settings.goldApiDesc')}</span>
              </li>
              <li>
                <button type="button" onClick={() => void openLink('https://goldprice.org')}>
                  Goldprice.org <ExternalLink size={13} />
                </button>
                <span>{t('settings.goldpriceDesc')}</span>
              </li>
              <li>
                <button type="button" onClick={() => void openLink('https://www.gold.de')}>
                  GOLD.DE <ExternalLink size={13} />
                </button>
                <span>{t('settings.goldDeDesc')}</span>
              </li>
              <li>
                <button type="button" onClick={() => void openLink('https://stooq.com')}>
                  Stooq <ExternalLink size={13} />
                </button>
                <span>{t('settings.stooqDesc')}</span>
              </li>
              <li>
                <button type="button" onClick={() => void openLink('https://frankfurter.dev')}>
                  Frankfurter / ECB <ExternalLink size={13} />
                </button>
                <span>{t('settings.frankfurterDesc')}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="disclaimer">
          <AlertTriangle size={15} />
          <span>{t('settings.disclaimer')}</span>
        </div>
      </section>

      <SourceModal
        open={sourceModal.open}
        source={sourceModal.source}
        nextPriority={nextPriority}
        onClose={() => setSourceModal({ open: false })}
        onSave={(saved) => {
          if (sourceModal.source) {
            updateSource(sourceModal.source.id, saved)
            pushToast(t('settings.sourceUpdated'), 'success')
          } else {
            addSource(saved)
            pushToast(t('settings.sourceAdded'), 'success')
          }
          setSourceModal({ open: false })
        }}
      />

      <PasswordModal open={passwordOpen} onClose={() => setPasswordOpen(false)} />

      <ConfirmDialog
        open={resetOpen}
        title={t('settings.resetTitle')}
        message={t('settings.resetMessage')}
        confirmLabel={t('settings.resetConfirm')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setResetOpen(false)}
        onConfirm={() => {
          resetSources()
          setResetOpen(false)
          pushToast(t('settings.sourcesReset'), 'success')
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteSource)}
        title={t('settings.deleteSourceTitle')}
        message={
          deleteSource
            ? t('settings.deleteSourceMessage', { name: deleteSource.name })
            : ''
        }
        confirmLabel={t('settings.deleteSourceConfirm')}
        cancelLabel={t('common.cancel')}
        danger
        onCancel={() => setDeleteSource(undefined)}
        onConfirm={() => {
          if (!deleteSource) return
          removeSource(deleteSource.id)
          setTestResults((current) => {
            const next = { ...current }
            delete next[deleteSource.id]
            return next
          })
          setDeleteSource(undefined)
          pushToast(t('settings.sourceRemoved'), 'success')
        }}
      />
    </div>
  )
}
