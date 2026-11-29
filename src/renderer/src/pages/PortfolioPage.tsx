import { useMemo, useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  Coins,
  Plus,
  RefreshCw,
  Sparkles
} from 'lucide-react'
import { METALS, type Holding } from '@shared/types'
import { addDaysKey, downsample, todayKey } from '@shared/valuation'
import { useApp } from '../store'
import {
  deriveHistory,
  deriveSummary,
  deriveValuations,
  displayMetalPrice,
  sparklinePoints
} from '../lib/derive'
import { formatClock, formatGrams, formatMoney, formatPercent } from '../lib/format'
import { PageHeader } from '../components/PageHeader'
import { MetalPriceCard } from '../components/MetalPriceCard'
import { AllocationCard } from '../components/AllocationCard'
import { HoldingsTable } from '../components/HoldingsTable'
import { HoldingModal } from '../components/HoldingModal'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { HeroSpark } from '../components/HeroSpark'
import { SalesTable } from '../components/SalesTable'

export function PortfolioPage(): React.JSX.Element {
  const data = useApp((state) => state.data)
  const market = useApp((state) => state.market)
  const refreshMarket = useApp((state) => state.refreshMarket)
  const deleteHolding = useApp((state) => state.deleteHolding)
  const loadSample = useApp((state) => state.loadSample)
  const pushToast = useApp((state) => state.pushToast)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Holding | undefined>(undefined)
  const [deleting, setDeleting] = useState<Holding | undefined>(undefined)

  const summary = useMemo(() => (data ? deriveSummary(data, market) : null), [data, market])
  const valuations = useMemo(
    () => (data ? deriveValuations(data, market) : []),
    [data, market]
  )
  const trend = useMemo(() => {
    if (!data) return []
    return downsample(deriveHistory(data, market, addDaysKey(todayKey(), -92)), 90)
  }, [data, market])

  if (!data || !summary) return <></>

  const currency = data.settings.currency
  const sales = data.sales ?? []
  const trendChange =
    trend.length > 1 && trend[0] && trend[trend.length - 1]
      ? trend[trend.length - 1]!.value - trend[0]!.value
      : undefined
  const trendChangePct =
    trendChange !== undefined && trend[0] && trend[0].value > 0
      ? (trendChange / trend[0].value) * 100
      : undefined
  const sourceLabel =
    [
      ...new Set(Object.values(market.quotes).map((quote) => quote?.sourceName)),
      Object.keys(market.retail).length > 0 ? 'GOLD.DE Händlerpreise' : undefined
    ]
      .filter(Boolean)
      .join(', ') || 'Spotpreise'
  const hasHoldings = data.holdings.length > 0
  const gainPositive = (summary.gain ?? 0) >= 0
  const dayPositive = (summary.dayChange ?? 0) >= 0
  const missingCosts = summary.totalCount - summary.investedCount

  function openAdd(): void {
    setEditing(undefined)
    setModalOpen(true)
  }

  function openEdit(holding: Holding): void {
    setEditing(holding)
    setModalOpen(true)
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="Übersicht"
        title="Portfolio"
        subtitle={
          <>
            {market.fetchedAt ? (
              <>
                Zuletzt aktualisiert um {formatClock(market.fetchedAt)} Uhr · Quellen: {sourceLabel}
              </>
            ) : (
              <>Kurse werden geladen …</>
            )}
          </>
        }
        actions={
          <>
            <button
              type="button"
              className="button secondary"
              onClick={() => void refreshMarket()}
              disabled={market.loading}
            >
              <RefreshCw size={16} className={market.loading ? 'spin' : ''} />
              Aktualisieren
            </button>
            <button type="button" className="button primary" onClick={openAdd}>
              <Plus size={16} />
              Position
            </button>
          </>
        }
      />

      {market.error && (
        <div className="banner warning">
          <AlertCircle size={17} />
          <span>{market.error}</span>
        </div>
      )}

      {hasHoldings ? (
        <section className="value-hero">
          <div className="hero-panel">
            <div className="hero-glow" />
            <div className="hero-top">
              <div>
                <span className="eyebrow">Gesamtwert</span>
                <div className="hero-value">{formatMoney(summary.currentValue, currency)}</div>
                <div className="hero-day">
                  <span className={`change-pill ${summary.dayChange === undefined ? 'flat' : dayPositive ? 'positive' : 'negative'}`}>
                    {summary.dayChange === undefined
                      ? 'Tagesveränderung –'
                      : `${formatMoney(summary.dayChange, currency, { sign: true })} heute (${formatPercent(summary.dayChangePct, { sign: true })})`}
                  </span>
                  <span className="hero-date">
                    {new Intl.DateTimeFormat('de-DE', {
                      weekday: 'long',
                      day: '2-digit',
                      month: 'long'
                    }).format(new Date())}
                  </span>
                </div>
              </div>
              <div className="hero-total-weight">
                <span>Feingewicht</span>
                <strong>{formatGrams(summary.fineWeightTotal)}</strong>
              </div>
            </div>

            <div className="hero-stats">
              <div className="hero-stat">
                <span>Einstand {missingCosts > 0 && <em>(bekannt)</em>}</span>
                <strong>{summary.investedCount > 0 ? formatMoney(summary.invested, currency) : '–'}</strong>
                <small>
                  {summary.investedCount} von {summary.totalCount} Positionen mit Kaufdaten
                </small>
              </div>
              <div className="hero-stat">
                <span>Gewinn / Verlust</span>
                <strong className={summary.gain === undefined ? '' : gainPositive ? 'positive' : 'negative'}>
                  {summary.gain === undefined
                    ? '–'
                    : `${formatMoney(summary.gain, currency, { sign: true })}`}
                </strong>
                <small className={summary.gain === undefined ? '' : gainPositive ? 'positive' : 'negative'}>
                  {summary.gainPct === undefined
                    ? 'Kaufdaten ergänzen für Performance'
                    : `${formatPercent(summary.gainPct, { sign: true })} seit Kauf`}
                </small>
              </div>
              <div className="hero-stat">
                <span>Metalle</span>
                <strong>{summary.allocations.length}</strong>
                <small>
                  {METALS.filter((metal) => summary.fineWeightByMetal[metal] > 0)
                    .map((metal) => `${metal === 'gold' ? 'Gold' : metal === 'silver' ? 'Silber' : 'Platin'} ${formatGrams(summary.fineWeightByMetal[metal])}`)
                    .join(' · ') || 'Noch keine Bestände'}
                </small>
              </div>
            </div>

            <div className="hero-trend">
              <div className="hero-trend-head">
                <span>
                  Wertentwicklung <em>letzte 90 Tage</em>
                </span>
                <strong
                  className={
                    trendChangePct === undefined
                      ? 'flat'
                      : trendChangePct >= 0
                        ? 'positive'
                        : 'negative'
                  }
                >
                  {trendChange === undefined
                    ? '–'
                    : `${formatMoney(trendChange, currency, { sign: true })} (${formatPercent(trendChangePct, { sign: true })})`}
                </strong>
              </div>
              <div className="hero-trend-chart">
                <HeroSpark points={trend} />
              </div>
            </div>
          </div>
          <AllocationCard summary={summary} />
        </section>
      ) : (
        <section className="empty-portfolio">
          <div className="empty-portfolio-visual" aria-hidden="true">
            <div className="empty-bar empty-bar-1" />
            <div className="empty-bar empty-bar-2" />
            <div className="empty-bar empty-bar-3" />
            <Sparkles size={18} className="empty-spark" />
          </div>
          <span className="eyebrow">Willkommen bei value</span>
          <h2>Ihr Edelmetallvermögen beginnt hier.</h2>
          <p>
            Erfassen Sie Münzen und Barren, hinterlegen Sie optional Kaufpreis und Datum –
            value berechnet den aktuellen Metallwert und den Verlauf.
          </p>
          <div className="empty-actions">
            <button type="button" className="button primary" onClick={openAdd}>
              <Plus size={16} />
              Erste Position anlegen
            </button>
            <button
              type="button"
              className="button secondary"
              onClick={() => {
                loadSample()
                pushToast('Beispielportfolio geladen – jederzeit anpassbar.', 'info')
              }}
            >
              <Coins size={16} />
              Beispielportfolio laden
            </button>
          </div>
          <div className="empty-steps">
            <div>
              <span>01</span>
              <strong>Position erfassen</strong>
              <p>Münze oder Barren auswählen, Anzahl und Feingewicht prüfen.</p>
            </div>
            <div>
              <span>02</span>
              <strong>Kaufdaten ergänzen</strong>
              <p>Optional Preis und Datum für Einstand und Performance.</p>
            </div>
            <div>
              <span>03</span>
              <strong>Entwicklung verfolgen</strong>
              <p>Aktuelle Kurse und historische Wertentwicklung im Blick.</p>
            </div>
          </div>
        </section>
      )}

      <section className="metal-grid">
        {METALS.map((metal) => (
          <MetalPriceCard
            key={metal}
            metal={metal}
            quote={market.quotes[metal]}
            display={displayMetalPrice(market.quotes[metal], currency, market.fx)}
            sparkline={sparklinePoints(market, metal)}
            sourceLabel={market.historySources[metal]?.name ?? market.quotes[metal]?.sourceName}
          />
        ))}
      </section>

      {hasHoldings && (
        <section className="holdings-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">Bestand</span>
              <h2>
                Positionen <span className="count-badge">{data.holdings.length}</span>
              </h2>
            </div>
            <button type="button" className="button secondary small" onClick={openAdd}>
              <Plus size={15} />
              Hinzufügen
            </button>
          </div>
          <HoldingsTable
            valuations={valuations}
            currency={currency}
            onEdit={openEdit}
            onDelete={(holding) => setDeleting(holding)}
          />
        </section>
      )}

      {sales.length > 0 && (
        <section className="sales-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">Historie</span>
              <h2>
                Verkäufe <span className="count-badge">{sales.length}</span>
              </h2>
            </div>
          </div>
          <SalesTable sales={sales} />
        </section>
      )}

      {market.warnings.length > 0 && (
        <details className="data-warnings">
          <summary>
            <AlertTriangle size={14} />
            {market.warnings.length} Quellenhinweis{market.warnings.length === 1 ? '' : 'e'}
          </summary>
          <ul>
            {market.warnings.map((warning, index) => (
              <li key={`${warning.message}-${index}`}>{warning.message}</li>
            ))}
          </ul>
        </details>
      )}

      <HoldingModal
        open={modalOpen}
        holding={editing}
        onClose={() => {
          setModalOpen(false)
          setEditing(undefined)
        }}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Position löschen?"
        message={
          deleting
            ? `„${deleting.name}“ wird aus dem Portfolio entfernt. Die verschlüsselte Datei wird automatisch aktualisiert.`
            : ''
        }
        confirmLabel="Löschen"
        danger
        onCancel={() => setDeleting(undefined)}
        onConfirm={() => {
          if (!deleting) return
          deleteHolding(deleting.id)
          pushToast('Position gelöscht.', 'success')
          setDeleting(undefined)
        }}
      />
    </div>
  )
}
