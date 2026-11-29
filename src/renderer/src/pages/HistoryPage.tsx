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
import { formatClock, formatDate, formatMoney, formatPercent } from '../lib/format'
import { useI18n } from '../lib/useI18n'
import { PageHeader } from '../components/PageHeader'
import { HistoryChart } from '../components/HistoryChart'

const RANGES: HistoryRange[] = ['1M', '6M', '1Y', '5Y', 'MAX']

export function HistoryPage(): React.JSX.Element {
  const data = useApp((state) => state.data)
  const market = useApp((state) => state.market)
  const refreshMarket = useApp((state) => state.refreshMarket)
  const setPage = useApp((state) => state.setPage)
  const { t } = useI18n()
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
        eyebrow={t('history.eyebrow')}
        title={t('history.title')}
        subtitle={`${t('history.subtitle')}${
          market.fetchedAt ? t('history.updated', { time: formatClock(market.fetchedAt) }) : ''
        }`}
        actions={
          <button
            type="button"
            className="button secondary"
            onClick={() => void refreshMarket()}
            disabled={market.loading}
          >
            <RefreshCw size={16} className={market.loading ? 'spin' : ''} />
            {t('common.refresh')}
          </button>
        }
      />

      {!hasHoldings ? (
        <section className="chart-empty">
          <span className="chart-empty-icon">
            <TrendingUp size={28} />
          </span>
          <h2>{t('history.emptyTitle')}</h2>
          <p>{t('history.emptyText')}</p>
          <button type="button" className="button primary" onClick={() => setPage('portfolio')}>
            {t('history.toPortfolio')}
          </button>
        </section>
      ) : (
        <>
          <section className="metric-grid">
            <div className="metric-card">
              <span>{t('history.currentValue')}</span>
              <strong>{formatMoney(last?.value, currency)}</strong>
              <small>
                {last ? t('price.asOf', { date: formatDate(last.date) }) : t('price.noData')}
              </small>
            </div>
            <div className="metric-card">
              <span>{t('history.periodChange')}</span>
              <strong className={change === undefined ? '' : positive ? 'positive' : 'negative'}>
                {change === undefined
                  ? '–'
                  : `${formatMoney(change, currency, { sign: true })}`}
              </strong>
              <small className={changePct === undefined ? '' : positive ? 'positive' : 'negative'}>
                {changePct === undefined ? '–' : formatPercent(changePct, { sign: true })}
                {first ? ` ${t('history.since', { date: formatDate(first.date) })}` : ''}
              </small>
            </div>
            <div className="metric-card">
              <span>{t('history.highLow')}</span>
              <strong>{formatMoney(high, currency)}</strong>
              <small>{t('history.low', { value: formatMoney(low, currency) })}</small>
            </div>
            <div className="metric-card">
              <span>{t('history.invested')}</span>
              <strong>
                {lastInvested === undefined ? '–' : formatMoney(lastInvested, currency)}
              </strong>
              <small>
                {lastInvested === undefined || last?.value === undefined
                  ? t('history.noCompletePurchaseData')
                  : t('history.bookGain', {
                      value: formatMoney(last.value - lastInvested, currency, { sign: true })
                    })}
              </small>
            </div>
          </section>

          <section className="chart-card">
            <div className="chart-card-head">
              <div>
                <span className="eyebrow">{t('history.portfolioValue')}</span>
                <h2>{t('history.development')}</h2>
                <div className="chart-legend">
                  <span>
                    <i className="legend-line gold" /> {t('history.portfolioValue')}
                  </span>
                  {lastInvested !== undefined && (
                    <span>
                      <i className="legend-line dashed" /> {t('history.investedLegend')}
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
              <div className="segmented" role="group" aria-label={t('history.range')}>
                {RANGES.map((entry) => (
                  <button
                    key={entry}
                    type="button"
                    className={range === entry ? 'active' : ''}
                    onClick={() => setRange(entry)}
                  >
                    {t(`range.${entry}`)}
                  </button>
                ))}
              </div>
            </div>

            {enoughData ? (
              <HistoryChart points={history} currency={currency} />
            ) : (
              <div className="chart-insufficient">
                <CalendarRange size={24} />
                <strong>{t('history.insufficientTitle')}</strong>
                <p>
                  {range === 'MAX'
                    ? t('history.insufficientMax')
                    : t('history.insufficientRange')}
                </p>
              </div>
            )}

            <div className="chart-foot">
              <span>
                {t('history.period', {
                  from: first ? formatDate(first.date) : '–',
                  to: last ? formatDate(last.date) : '–'
                })}
              </span>
              <span>
                {sourceNames
                  ? t('history.courses', { sources: sourceNames })
                  : t('history.coursesLoading')}
              </span>
            </div>
            {usesRetail && <div className="chart-retail-note">{t('history.retailNote')}</div>}
          </section>

          {missingPurchaseDates > 0 && (
            <div className="banner info">
              <CalendarRange size={17} />
              <span>
                {missingPurchaseDates === 1
                  ? t('history.missingPurchaseOne')
                  : t('history.missingPurchaseOther', { count: missingPurchaseDates })}
              </span>
            </div>
          )}
        </>
      )}
    </div>
  )
}
