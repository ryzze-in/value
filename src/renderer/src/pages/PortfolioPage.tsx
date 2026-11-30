import { useMemo, useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  Coins,
  Plus,
  RefreshCw,
  Sparkles
} from 'lucide-react'
import { METALS, OVERVIEW_RANGES, type Holding, type OverviewRange } from '@shared/types'
import { downsample, fxRateAt, seriesChange, seriesSince, todayKey } from '@shared/valuation'
import { useApp } from '../store'
import {
  deriveHistory,
  deriveSummary,
  deriveValuations,
  displayMetalPrice,
  overviewRangeStart,
  sparklinePoints
} from '../lib/derive'
import { formatClock, formatGrams, formatMoney, formatPercent } from '../lib/format'
import { useI18n } from '../lib/useI18n'
import { catalogDisplayName } from '../lib/catalogNames'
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
  const updateSettings = useApp((state) => state.updateSettings)
  const { t, locale } = useI18n()

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Holding | undefined>(undefined)
  const [deleting, setDeleting] = useState<Holding | undefined>(undefined)

  const overviewRange = data?.settings.overviewRange ?? '3M'
  const summary = useMemo(() => (data ? deriveSummary(data, market) : null), [data, market])
  const valuations = useMemo(
    () => (data ? deriveValuations(data, market) : []),
    [data, market]
  )
  const rangeFrom = useMemo(
    () => (data ? overviewRangeStart(overviewRange, data.holdings) : ''),
    [data, overviewRange]
  )
  const trend = useMemo(() => {
    if (!data || !rangeFrom) return []
    return downsample(deriveHistory(data, market, rangeFrom), 150)
  }, [data, market, rangeFrom])

  if (!data || !summary) return <></>

  const currency = data.settings.currency
  const sales = data.sales ?? []
  const visibleMetals = METALS.filter((metal) =>
    data.settings.visibleMetals.includes(metal)
  )
  const displayedMetals = visibleMetals.length > 0 ? visibleMetals : [...METALS]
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
      Object.keys(market.retail).length > 0 ? t('settings.retailTitle') : undefined
    ]
      .filter(Boolean)
      .join(', ') || t('nav.spotPrices')
  const hasHoldings = data.holdings.length > 0
  const gainPositive = (summary.gain ?? 0) >= 0
  const dayPositive = (summary.dayChange ?? 0) >= 0
  const missingCosts = summary.totalCount - summary.investedCount
  const now = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: '2-digit',
    month: 'long'
  }).format(new Date())

  function openAdd(): void {
    setEditing(undefined)
    setModalOpen(true)
  }

  function openEdit(holding: Holding): void {
    setEditing(holding)
    setModalOpen(true)
  }

  function setRange(range: OverviewRange): void {
    updateSettings({ overviewRange: range })
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow={t('portfolio.eyebrow')}
        title={t('portfolio.title')}
        subtitle={
          market.fetchedAt ? (
            t('portfolio.subtitleUpdated', {
              time: formatClock(market.fetchedAt),
              sources: sourceLabel
            })
          ) : (
            t('portfolio.subtitleLoading')
          )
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
              {t('common.refresh')}
            </button>
            <button type="button" className="button primary" onClick={openAdd}>
              <Plus size={16} />
              {t('portfolio.addPosition')}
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
                <span className="eyebrow">{t('portfolio.totalValue')}</span>
                <div className="hero-value">{formatMoney(summary.currentValue, currency)}</div>
                <div className="hero-day">
                  <span
                    className={`change-pill ${
                      summary.dayChange === undefined
                        ? 'flat'
                        : dayPositive
                          ? 'positive'
                          : 'negative'
                    }`}
                  >
                    {summary.dayChange === undefined
                      ? `${t('portfolio.dayChange')} –`
                      : `${t('price.today', {
                          value: formatMoney(summary.dayChange, currency, { sign: true })
                        })} (${formatPercent(summary.dayChangePct, { sign: true })})`}
                  </span>
                  <span className="hero-date">{now}</span>
                </div>
              </div>
              <div className="hero-total-weight">
                <span>{t('portfolio.weight')}</span>
                <strong>{formatGrams(summary.fineWeightTotal)}</strong>
              </div>
            </div>

            <div className="hero-stats">
              <div className="hero-stat">
                <span>
                  {t('portfolio.invested')}{' '}
                  {missingCosts > 0 && <em>{t('portfolio.known')}</em>}
                </span>
                <strong>
                  {summary.investedCount > 0 ? formatMoney(summary.invested, currency) : '–'}
                </strong>
                <small>
                  {t('portfolio.positionsWithPurchase', {
                    known: summary.investedCount,
                    total: summary.totalCount
                  })}
                </small>
              </div>
              <div className="hero-stat">
                <span>{t('portfolio.gainLoss')}</span>
                <strong
                  className={
                    summary.gain === undefined ? '' : gainPositive ? 'positive' : 'negative'
                  }
                >
                  {summary.gain === undefined
                    ? '–'
                    : `${formatMoney(summary.gain, currency, { sign: true })}`}
                </strong>
                <small
                  className={
                    summary.gain === undefined ? '' : gainPositive ? 'positive' : 'negative'
                  }
                >
                  {summary.gainPct === undefined
                    ? t('portfolio.addPurchaseData')
                    : t('portfolio.sincePurchase', {
                        percent: formatPercent(summary.gainPct, { sign: true })
                      })}
                </small>
              </div>
              <div className="hero-stat">
                <span>{t('portfolio.metals')}</span>
                <strong>{summary.allocations.length}</strong>
                <small>
                  {METALS.filter((metal) => summary.fineWeightByMetal[metal] > 0)
                    .map(
                      (metal) =>
                        `${t(`metal.${metal}`)} ${formatGrams(summary.fineWeightByMetal[metal])}`
                    )
                    .join(' · ') || t('portfolio.noHoldings')}
                </small>
              </div>
            </div>

            <div className="hero-trend">
              <div className="hero-trend-head">
                <span>
                  {t('portfolio.trend')}{' '}
                  <em>{t(`range.long.${overviewRange}`)}</em>
                </span>
                <div className="hero-trend-actions">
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
                      : `${formatMoney(trendChange, currency, { sign: true })} (${formatPercent(
                          trendChangePct,
                          { sign: true }
                        )})`}
                  </strong>
                </div>
              </div>
              <div className="hero-trend-range">
                <div className="segmented mini" role="group" aria-label={t('portfolio.trend')}>
                  {OVERVIEW_RANGES.map((range) => (
                    <button
                      key={range}
                      type="button"
                      className={overviewRange === range ? 'active' : ''}
                      onClick={() => setRange(range)}
                    >
                      {t(`range.${range}`)}
                    </button>
                  ))}
                </div>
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
          <span className="eyebrow">{t('portfolio.emptyEyebrow')}</span>
          <h2>{t('portfolio.emptyTitle')}</h2>
          <p>{t('portfolio.emptyText')}</p>
          <div className="empty-actions">
            <button type="button" className="button primary" onClick={openAdd}>
              <Plus size={16} />
              {t('portfolio.firstPosition')}
            </button>
            <button
              type="button"
              className="button secondary"
              onClick={() => {
                loadSample()
                pushToast(t('portfolio.sampleLoaded'), 'info')
              }}
            >
              <Coins size={16} />
              {t('portfolio.loadSample')}
            </button>
          </div>
          <div className="empty-steps">
            <div>
              <span>01</span>
              <strong>{t('portfolio.step1.title')}</strong>
              <p>{t('portfolio.step1.text')}</p>
            </div>
            <div>
              <span>02</span>
              <strong>{t('portfolio.step2.title')}</strong>
              <p>{t('portfolio.step2.text')}</p>
            </div>
            <div>
              <span>03</span>
              <strong>{t('portfolio.step3.title')}</strong>
              <p>{t('portfolio.step3.text')}</p>
            </div>
          </div>
        </section>
      )}

      <section className={`metal-grid visible-${displayedMetals.length}`}>
        {displayedMetals.map((metal) => {
          const display = displayMetalPrice(market.quotes[metal], currency, market.fx)
          const period = seriesChange(seriesSince(market.history[metal] ?? [], rangeFrom))
          const fxRate = fxRateAt(currency, todayKey(), market.fx)
          const changeAbs =
            period && fxRate !== undefined ? period.changeAbs * fxRate : undefined
          return (
            <MetalPriceCard
              key={metal}
              metal={metal}
              quote={market.quotes[metal]}
              display={display}
              range={overviewRange}
              periodChange={
                period
                  ? {
                      changePct: period.changePct,
                      ...(changeAbs !== undefined ? { changeAbs } : {})
                    }
                  : undefined
              }
              sparkline={sparklinePoints(market, metal, rangeFrom)}
              sourceLabel={market.historySources[metal]?.name ?? market.quotes[metal]?.sourceName}
            />
          )
        })}
      </section>

      {hasHoldings && (
        <section className="holdings-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">{t('portfolio.holdingsEyebrow')}</span>
              <h2>
                {t('portfolio.positionsTitle')}{' '}
                <span className="count-badge">{data.holdings.length}</span>
              </h2>
            </div>
            <button type="button" className="button secondary small" onClick={openAdd}>
              <Plus size={15} />
              {t('portfolio.positionAdd')}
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
              <span className="eyebrow">{t('portfolio.salesEyebrow')}</span>
              <h2>
                {t('portfolio.salesTitle')} <span className="count-badge">{sales.length}</span>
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
            {t(
              market.warnings.length === 1
                ? 'portfolio.warningCount'
                : 'portfolio.warningCountPlural',
              { count: market.warnings.length }
            )}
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
        title={t('portfolio.deleteTitle')}
        message={
          deleting
            ? t('portfolio.deleteMessage', {
                name: catalogDisplayName(deleting.catalogId, deleting.name, t)
              })
            : ''
        }
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        danger
        onCancel={() => setDeleting(undefined)}
        onConfirm={() => {
          if (!deleting) return
          deleteHolding(deleting.id)
          pushToast(t('portfolio.positionDeleted'), 'success')
          setDeleting(undefined)
        }}
      />
    </div>
  )
}
