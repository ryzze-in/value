import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { Area, AreaChart, ResponsiveContainer } from 'recharts'
import { METAL_META, TROY_OUNCE_GRAMS, type Metal, type OverviewRange, type PriceQuote } from '@shared/types'
import type { DisplayMetalPrice } from '../lib/derive'
import { formatDate, formatMoney, formatNumber, formatPercent } from '../lib/format'
import { useI18n } from '../lib/useI18n'
import { MetalBadge } from './MetalBadge'

export interface MetalPeriodChange {
  changePct?: number
  changeAbs?: number
}

export function MetalPriceCard({
  metal,
  quote,
  display,
  range,
  periodChange,
  sparkline,
  sourceLabel
}: {
  metal: Metal
  quote?: PriceQuote
  display?: DisplayMetalPrice
  range: OverviewRange
  periodChange?: MetalPeriodChange
  sparkline: Array<{ date: string; value: number }>
  sourceLabel?: string
}): React.JSX.Element {
  const { t } = useI18n()
  const meta = METAL_META[metal]
  const currency = display?.currency ?? 'EUR'
  const changePct = periodChange?.changePct
  const positive = (changePct ?? 0) >= 0
  const gradientId = `spark-${metal}`

  return (
    <article className="metal-card" data-metal={metal}>
      <div className="metal-card-head">
        <div className="metal-card-title">
          <MetalBadge metal={metal} size={34} />
          <div>
            <strong>{t(`metal.${metal}`)}</strong>
            <span>
              {meta.symbol} · {sourceLabel ?? t('price.spot')}
            </span>
          </div>
        </div>
        <span
          className={`change-pill ${changePct === undefined ? 'flat' : positive ? 'positive' : 'negative'}`}
          title={t(`range.long.${range}`)}
        >
          {changePct === undefined ? (
            '–'
          ) : (
            <>
              {positive ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
              {formatPercent(changePct, { sign: false })}
            </>
          )}
        </span>
      </div>

      <div className="metal-card-price">
        <strong>{formatMoney(display?.perGram, currency, { maximumFractionDigits: 2 })}</strong>
        <span>{t('price.perGram')}</span>
      </div>

      <div className="metal-card-sub">
        <span>
          {t('price.perOunce', { price: formatMoney(display?.perOz, currency) })}
        </span>
        <span className="metal-card-ounce">
          {(display ? display.perOz / TROY_OUNCE_GRAMS : 0) > 0
            ? `1 oz = ${formatNumber(TROY_OUNCE_GRAMS, 4)} g`
            : ''}
        </span>
      </div>

      <div className="metal-spark">
        {sparkline.length > 2 ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={sparkline} margin={{ top: 6, right: 0, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={meta.color} stopOpacity={0.32} />
                  <stop offset="100%" stopColor={meta.color} stopOpacity={0} />
                </linearGradient>
              </defs>
              <Area
                type="monotone"
                dataKey="value"
                stroke={meta.color}
                strokeWidth={1.8}
                fill={`url(#${gradientId})`}
                isAnimationActive={false}
                dot={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="spark-placeholder" />
        )}
      </div>

      <div className="metal-card-foot">
        <span>
          {quote ? t('price.asOf', { date: formatDate(quote.date) }) : t('price.noData')}
        </span>
        <span className={changePct === undefined ? '' : positive ? 'positive' : 'negative'}>
          {periodChange?.changeAbs !== undefined
            ? t('price.periodChange', {
                range: t(`range.${range}`),
                value: formatMoney(periodChange.changeAbs, currency, { sign: true })
              })
            : ''}
        </span>
      </div>
    </article>
  )
}
