import { useMemo, useState } from 'react'
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarRange,
  RefreshCw,
  TrendingUp
} from 'lucide-react'
import { useApp } from '../store'
import {
  deriveHistory,
  historyRangeStart,
  type HistoryRange
} from '../lib/derive'
import {
  formatClock,
  formatDate,
  formatMoney,
  formatPercent
} from '../lib/format'
import { PageHeader } from '../components/PageHeader'
import { HistoryChart } from '../components/HistoryChart'

const RANGES: Array<{ id: HistoryRange; label: string }> = [
  { id: '1M', label: '1 M' },
  { id: '6M', label: '6 M' },
  { id: '1Y', label: '1 J' },
  { id: '5Y', label: '5 J' },
  { id: 'MAX', label: 'Max' }
]

export function HistoryPage(): React.JSX.Element {
  const data = useApp((state) => state.data)
  const market = useApp((state) => state.market)
  const refreshMarket = useApp((state) => state.refreshMarket)
  const setPage = useApp((state) => state.setPage)
  const [range, setRange] = useState<HistoryRange>('1Y')

  const history = useMemo(() => {
    if (!data) return []
    return deriveHistory(data, market, historyRangeStart(range, data.holdings))
  }, [data, market, range])

  if (!data) return <></>

  const currency = data.settings.currency
  const first = history[0]
  const last = history[history.length - 1]
  const change = first && last ? last.value - first.value : undefined
  const changePct = first && last && first.value > 0 ? (change! / first.value) * 100 : undefined
  const high = history.length > 0 ? Math.max(...history.map((point) => point.value)) : undefined
  const low = history.length > 0 ? Math.min(...history.map((point) => point.value)) : undefined
  const lastInvested = [...history].reverse().find((point) => point.invested !== undefined)?.invested
  const positive = (change ?? 0) >= 0
  const missingPurchaseDates = data.holdings.filter((holding) => !holding.purchase).length
  const usesRetail = data.holdings.some(
    (holding) => holding.priceMode === 'ask' || holding.priceMode === 'bid'
  )
  const hasHoldings = data.holdings.length > 0
  const enoughData = history.length > 1
  const sourceNames = [
    ...new Set(
      Object.values(market.historySources)
        .map((source) => source?.name)
        .filter(Boolean)
    )
  ].join(', ')

  return (
    <div className="page">
      <PageHeader
        eyebrow="Analyse"
        title="Wertverlauf"
        subtitle={
          <>
            Entwicklung auf Basis historischer Kurse
            {market.fetchedAt ? ` · aktualisiert ${formatClock(market.fetchedAt)} Uhr` : ''}
          </>
        }
        actions={
          <button
            type="button"
            className="button secondary"
            onClick={() => void refreshMarket()}
            disabled={market.loading}
          >
            <RefreshCw size={16} className={market.loading ? 'spin' : ''} />
            Aktualisieren
          </button>
        }
      />

      {!hasHoldings ? (
        <section className="chart-empty">
          <span className="chart-empty-icon">
            <TrendingUp size={28} />
          </span>
          <h2>Noch kein Wertverlauf</h2>
          <p>
            Sobald Sie Positionen erfassen, zeigt value hier die Entwicklung Ihres
            Edelmetallvermögens. Mit Kaufdatum und Kaufpreis zusätzlich den Einstand.
          </p>
          <button type="button" className="button primary" onClick={() => setPage('portfolio')}>
            Zum Portfolio
          </button>
        </section>
      ) : (
        <>
          <section className="metric-grid">
            <div className="metric-card">
              <span>Aktueller Wert</span>
              <strong>{formatMoney(last?.value, currency)}</strong>
              <small>{last ? `Stand ${formatDate(last.date)}` : 'Keine Kursdaten'}</small>
            </div>
            <div className="metric-card">
              <span>Veränderung Zeitraum</span>
              <strong className={change === undefined ? '' : positive ? 'positive' : 'negative'}>
                {change === undefined
                  ? '–'
                  : `${formatMoney(change, currency, { sign: true })}`}
              </strong>
              <small className={changePct === undefined ? '' : positive ? 'positive' : 'negative'}>
                {changePct === undefined ? '–' : formatPercent(changePct, { sign: true })}
                {first ? ` seit ${formatDate(first.date)}` : ''}
              </small>
            </div>
            <div className="metric-card">
              <span>Hoch / Tief</span>
              <strong>{formatMoney(high, currency)}</strong>
              <small>Tief {formatMoney(low, currency)}</small>
            </div>
            <div className="metric-card">
              <span>Einstand</span>
              <strong>{lastInvested === undefined ? '–' : formatMoney(lastInvested, currency)}</strong>
              <small>
                {lastInvested === undefined || last?.value === undefined
                  ? 'Keine vollständigen Kaufdaten'
                  : `Buchgewinn ${formatMoney(last.value - lastInvested, currency, { sign: true })}`}
              </small>
            </div>
          </section>

          <section className="chart-card">
            <div className="chart-card-head">
              <div>
                <span className="eyebrow">Portfoliowert</span>
                <h2>Entwicklung</h2>
                <div className="chart-legend">
                  <span>
                    <i className="legend-line gold" /> Portfoliowert
                  </span>
                  {lastInvested !== undefined && (
                    <span>
                      <i className="legend-line dashed" /> Einstand (bekannt)
                    </span>
                  )}
                  {first && last && (
                    <span className={`chart-range-change ${positive ? 'positive' : 'negative'}`}>
                      {positive ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                      {formatPercent(changePct, { sign: true })}
                    </span>
                  )}
                </div>
              </div>
              <div className="segmented" role="group" aria-label="Zeitraum">
                {RANGES.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    className={range === entry.id ? 'active' : ''}
                    onClick={() => setRange(entry.id)}
                  >
                    {entry.label}
                  </button>
                ))}
              </div>
            </div>

            {enoughData ? (
              <HistoryChart points={history} currency={currency} />
            ) : (
              <div className="chart-insufficient">
                <CalendarRange size={24} />
                <strong>Noch nicht genug Daten im Zeitraum</strong>
                <p>
                  {range === 'MAX'
                    ? 'Sobald historische Kurse geladen sind, erscheint hier der Verlauf.'
                    : 'Wählen Sie einen größeren Zeitraum oder ergänzen Sie Kaufdaten.'}
                </p>
              </div>
            )}

            <div className="chart-foot">
              <span>
                Zeitraum {first ? formatDate(first.date) : '–'} bis {last ? formatDate(last.date) : '–'}
              </span>
              <span>{sourceNames ? `Kurse: ${sourceNames}` : 'Kurse werden geladen'}</span>
            </div>
            {usesRetail && (
              <div className="chart-retail-note">
                Händlerpreise: GOLD.DE · Für die Historie wird das aktuelle Aufgeld auf die
                Metallwerte angewendet.
              </div>
            )}
          </section>

          {missingPurchaseDates > 0 && (
            <div className="banner info">
              <CalendarRange size={17} />
              <span>
                {missingPurchaseDates === 1
                  ? 'Eine Position hat kein Kaufdatum und wird ab dem Erfassungsdatum berücksichtigt.'
                  : `${missingPurchaseDates} Positionen haben kein Kaufdatum und werden ab dem Erfassungsdatum berücksichtigt.`}
              </span>
            </div>
          )}
        </>
      )}
    </div>
  )
}
