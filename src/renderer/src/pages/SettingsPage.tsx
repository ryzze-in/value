import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Database,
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
  CURRENCY_LABELS,
  THEMES,
  type SourceConfig,
  type SourceTestResult
} from '@shared/types'
import { useApp } from '../store'
import {
  errorText,
  formatDateTime,
  formatMoney
} from '../lib/format'
import { PageHeader } from '../components/PageHeader'
import { SourceModal } from '../components/SourceModal'
import { PasswordModal } from '../components/PasswordModal'
import { ConfirmDialog } from '../components/ConfirmDialog'

const REFRESH_OPTIONS = [0, 5, 15, 30, 60]
const THEME_LABELS: Record<(typeof THEMES)[number], string> = {
  dark: 'Dunkel',
  light: 'Hell',
  system: 'System'
}
const BUILT_IN_IDS = new Set([
  'yahoo-finance',
  'gold-api',
  'goldprice-org',
  'stooq'
])

function sourceSummary(source: SourceConfig): string {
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
      return 'data-asg.goldprice.org · Gold & Silber'
    default:
      return source.options.currentUrl || source.options.historyUrl || 'Eigene URL'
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
  const nextPriority = sources.length > 0 ? Math.max(...sources.map((source) => source.priority)) + 10 : 10

  if (!data) return <></>

  async function handleTest(source: SourceConfig): Promise<void> {
    setTestingId(source.id)
    try {
      const adapter = getAdapter(source.adapter)
      const allowed = metalListFromOption(source.options.metals)
      const metal =
        adapter.metals.find((entry) => !allowed || allowed.includes(entry)) ??
        adapter.metals[0] ??
        'gold'
      const result = await window.api.sources.test({
        source,
        metal
      })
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
    pushToast('Portfolio gespeichert.', 'success')
  }

  async function openLink(url: string): Promise<void> {
    try {
      await window.api.app.openExternal(url)
    } catch (linkError) {
      pushToast(errorText(linkError), 'error')
    }
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="Konfiguration"
        title="Einstellungen"
        subtitle="Währung, Datenquellen und Sicherheit Ihres Portfolios."
        actions={
          <button type="button" className="button secondary" onClick={() => void handleSaveNow()}>
            <Save size={16} className={saveState === 'saving' ? 'spin' : ''} />
            Jetzt speichern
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
              <h2>Anzeige & Kurse</h2>
              <p>Währung, Darstellung und Aktualisierungsintervall.</p>
            </div>
          </div>

          <div className="field">
            <label htmlFor="settings-currency">Portfoliowährung</label>
            <select
              id="settings-currency"
              value={data.settings.currency}
              onChange={(event) =>
                updateSettings({ currency: event.target.value as typeof data.settings.currency })
              }
            >
              {CURRENCIES.map((currency) => (
                <option key={currency} value={currency}>
                  {CURRENCY_LABELS[currency]}
                </option>
              ))}
            </select>
            <span className="field-hint">
              Metallpreise werden mit täglichen ECB-Referenzkursen umgerechnet.
            </span>
          </div>

          <div className="field">
            <label>Darstellung</label>
            <div className="segmented full">
              {THEMES.map((theme) => (
                <button
                  key={theme}
                  type="button"
                  className={data.settings.theme === theme ? 'active' : ''}
                  onClick={() => updateSettings({ theme })}
                >
                  {THEME_LABELS[theme]}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label htmlFor="settings-refresh">Automatisch aktualisieren</label>
            <select
              id="settings-refresh"
              value={data.settings.refreshMinutes}
              onChange={(event) => updateSettings({ refreshMinutes: Number(event.target.value) })}
            >
              {REFRESH_OPTIONS.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes === 0 ? 'Aus' : `Alle ${minutes} Minuten`}
                </option>
              ))}
            </select>
            <span className="field-hint">
              Historie wird zusätzlich beim Start und nach Änderungen geladen.
            </span>
          </div>
        </section>

        <section className="settings-card">
          <div className="settings-card-head">
            <span className="settings-icon">
              <ShieldCheck size={17} />
            </span>
            <div>
              <h2>Sicherheit & Datei</h2>
              <p>Verschlüsselte Einzeldatei, automatisch gespeichert.</p>
            </div>
          </div>

          <div className="file-info">
            <span>Portfoliodatei</span>
            <strong title={sessionPath ?? undefined}>{sessionPath?.split(/[\\/]/).pop() ?? '–'}</strong>
            <small title={sessionPath ?? undefined}>{sessionPath ?? '–'}</small>
          </div>

          <div className="info-grid">
            <div>
              <span>Zuletzt gespeichert</span>
              <strong>{lastSavedAt ? formatDateTime(lastSavedAt) : '–'}</strong>
            </div>
            <div>
              <span>Status</span>
              <strong>
                {saveState === 'saving'
                  ? 'Speichert …'
                  : saveState === 'error'
                    ? 'Fehler'
                    : 'Gespeichert'}
              </strong>
            </div>
          </div>

          <div className="button-row">
            <button type="button" className="button secondary small" onClick={() => setPasswordOpen(true)}>
              <KeyRound size={15} />
              Passwort ändern
            </button>
            <button
              type="button"
              className="button secondary small"
              onClick={() => {
                void lock().catch((lockError) => pushToast(errorText(lockError), 'error'))
              }}
            >
              <Lock size={15} />
              Sperren
            </button>
          </div>

          <div className="inline-note">
            <FolderSync size={15} />
            <span>
              Die Datei eignet sich zum Synchronisieren über OneDrive, Dropbox oder pCloud.
              Bitte nicht gleichzeitig auf mehreren Geräten bearbeiten. Bei jeder Speicherung
              bleibt eine <code>.bak</code>-Sicherung der vorherigen Version zurück.
            </span>
          </div>
        </section>
      </div>

      <section className="settings-card sources-card">
        <div className="settings-card-head with-actions">
          <span className="settings-icon">
            <Database size={17} />
          </span>
          <div className="grow">
            <h2>Datenquellen</h2>
            <p>
              Die Reihenfolge bestimmt den Fallback: oben stehen Quellen mit höherer Priorität.
            </p>
          </div>
          <button
            type="button"
            className="button primary small"
            onClick={() => setSourceModal({ open: true })}
          >
            <Plus size={15} />
            Quelle hinzufügen
          </button>
        </div>

        <div className="retail-setting">
          <span className="settings-icon small-icon">
            <Euro size={15} />
          </span>
          <div className="grow">
            <strong>Händlerpreise von GOLD.DE</strong>
            <span>
              Verkaufs- und Ankaufspreise für Katalog-Münzen und -Barren laden. Die Bewertung
              lässt sich pro Position umstellen.
            </span>
          </div>
          <label className="switch" title="Händlerpreise laden">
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
            const result = testResults[source.id]
            return (
              <div className={`source-row ${source.enabled ? '' : 'disabled'}`} key={source.id}>
                <div className="source-order">
                  <button
                    type="button"
                    className="icon-button subtle"
                    disabled={index === 0}
                    onClick={() => moveSource(index, -1)}
                    title="Nach oben"
                    aria-label="Priorität erhöhen"
                  >
                    <ArrowUp size={14} />
                  </button>
                  <span>{index + 1}</span>
                  <button
                    type="button"
                    className="icon-button subtle"
                    disabled={index === sources.length - 1}
                    onClick={() => moveSource(index, 1)}
                    title="Nach unten"
                    aria-label="Priorität verringern"
                  >
                    <ArrowDown size={14} />
                  </button>
                </div>

                <div className="source-main">
                  <div className="source-title">
                    <strong>{source.name}</strong>
                    {adapter.name !== source.name && (
                      <span className="source-adapter">{adapter.name}</span>
                    )}
                    {BUILT_IN_IDS.has(source.id) ? null : <span className="source-custom">Eigene</span>}
                  </div>
                  <span className="source-summary">{sourceSummary(source)}</span>
                  <div className="source-badges">
                    {adapter.supportsCurrent && <span>Spot</span>}
                    {adapter.supportsHistory && <span>Historie</span>}
                    <span>{adapter.metals.map((metal) => (metal === 'gold' ? 'Au' : metal === 'silver' ? 'Ag' : 'Pt')).join(' · ')}</span>
                  </div>
                  {result && (
                    <div className={`source-test-result inline ${result.ok ? 'ok' : 'fail'}`}>
                      {result.ok ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                      <span>
                        {result.message}
                        {result.priceUsdOz !== undefined
                          ? ` · ${formatMoney(result.priceUsdOz, 'USD')} / oz`
                          : ''}
                      </span>
                    </div>
                  )}
                </div>

                <label className="switch source-switch" title={source.enabled ? 'Deaktivieren' : 'Aktivieren'}>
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
                    title="Quelle testen"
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
                    title="Bearbeiten"
                    onClick={() => setSourceModal({ open: true, source })}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-button subtle danger-hover"
                    title="Löschen"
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
              <span>Keine Datenquelle aktiv. Fügen Sie mindestens eine Quelle hinzu.</span>
            </div>
          )}
        </div>

        <div className="sources-footer">
          <span>
            <Info size={14} />
            Quellen werden nur beim Laden von Kursen kontaktiert; das Portfolio bleibt lokal.
          </span>
          <button type="button" className="link-button" onClick={() => setResetOpen(true)}>
            <RotateCcw size={13} />
            Standardquellen wiederherstellen
          </button>
        </div>
      </section>

      <section className="settings-card about-card">
        <div className="settings-card-head">
          <span className="settings-icon">
            <Info size={17} />
          </span>
          <div>
            <h2>Über value</h2>
            <p>
              Version {info?.version ?? '0.3.0'} · {info?.platform ?? '–'} · lokale
              Desktop-Anwendung
            </p>
          </div>
        </div>

        <div className="about-grid">
          <div>
            <h3>Funktionsweise</h3>
            <p>
              value berechnet den aktuellen Metallwert aus Feingewicht, Anzahl und Spotpreis.
              Optional hinterlegte Kaufdaten liefern Einstand, Gewinn und einen Wertverlauf.
              Aufschläge für Münzen und Barren können pro Position ergänzt werden.
            </p>
            <p>
              Die Portfoliodatei ist eine einzelne, verschlüsselte Datei (AES-256-GCM,
              Schlüsselableitung mit scrypt). Das Passwort wird weder gespeichert noch
              übertragen. Es gibt keine Wiederherstellung – bitte sicher aufbewahren.
            </p>
          </div>
          <div>
            <h3>Datenquellen</h3>
            <ul className="link-list">
              <li>
                <button type="button" onClick={() => void openLink('https://finance.yahoo.com/commodities')}>
                  Yahoo Finance <ExternalLink size={13} />
                </button>
                <span>Historie und Kurse (GC=F, SI=F, PL=F), inoffiziell.</span>
              </li>
              <li>
                <button type="button" onClick={() => void openLink('https://gold-api.com')}>
                  Gold-API.com <ExternalLink size={13} />
                </button>
                <span>Aktuelle Spotpreise, kein API-Schlüssel.</span>
              </li>
              <li>
                <button type="button" onClick={() => void openLink('https://goldprice.org')}>
                  Goldprice.org <ExternalLink size={13} />
                </button>
                <span>Spot-Fallback für Gold und Silber.</span>
              </li>
              <li>
                <button type="button" onClick={() => void openLink('https://www.gold.de')}>
                  GOLD.DE <ExternalLink size={13} />
                </button>
                <span>Händler-Verkaufs- und Ankaufspreise pro Münz-/Barrentyp (EUR).</span>
              </li>
              <li>
                <button type="button" onClick={() => void openLink('https://stooq.com')}>
                  Stooq <ExternalLink size={13} />
                </button>
                <span>CSV-Historie, optional wegen Bot-Schutz.</span>
              </li>
              <li>
                <button type="button" onClick={() => void openLink('https://frankfurter.dev')}>
                  Frankfurter / ECB <ExternalLink size={13} />
                </button>
                <span>Tägliche Referenzkurse für die Währungsumrechnung.</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="disclaimer">
          <AlertTriangle size={15} />
          <span>
            Kurse sind indikativ und können vom tatsächlichen Händlerpreis abweichen.
            Futures-Kurse können einen Basisaufschlag gegenüber Spotpreisen haben. value ist
            keine Anlageberatung. LBMA-Benchmarks sind lizenzpflichtig und nicht enthalten.
          </span>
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
            pushToast('Quelle aktualisiert.', 'success')
          } else {
            addSource(saved)
            pushToast('Quelle hinzugefügt.', 'success')
          }
          setSourceModal({ open: false })
        }}
      />

      <PasswordModal open={passwordOpen} onClose={() => setPasswordOpen(false)} />

      <ConfirmDialog
        open={resetOpen}
        title="Standardquellen wiederherstellen?"
        message="Ihre eigene Quellenliste wird ersetzt. Eigene Quellen und Anpassungen gehen verloren."
        confirmLabel="Wiederherstellen"
        onCancel={() => setResetOpen(false)}
        onConfirm={() => {
          resetSources()
          setResetOpen(false)
          pushToast('Standardquellen wiederhergestellt.', 'success')
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteSource)}
        title="Quelle entfernen?"
        message={
          deleteSource
            ? `„${deleteSource.name}“ wird aus der Liste entfernt. Falls sie die letzte Quelle für ein Metall war, werden dessen Kurse nicht mehr aktualisiert.`
            : ''
        }
        confirmLabel="Entfernen"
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
          pushToast('Quelle entfernt.', 'success')
        }}
      />
    </div>
  )
}
