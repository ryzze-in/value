import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { Area, AreaChart, ResponsiveContainer } from 'recharts'
import { METAL_META, TROY_OUNCE_GRAMS, type Metal, type PriceQuote } from '@shared/types'
import type { DisplayMetalPrice } from '../lib/derive'
import { formatMoney, formatPercent } from '../lib/format'
import { MetalBadge } from './MetalBadge'

export function MetalPriceCard({
  metal,
  quote,
  display,
  sparkline,
  sourceLabel
}: {
  metal: Metal
  quote?: PriceQuote
  display?: DisplayMetalPrice
  sparkline: Array<{ date: string; value: number }>
  sourceLabel?: string
}): React.JSX.Element {
  const meta = METAL_META[metal]
  const currency = display?.currency ?? 'EUR'
  const positive = (display?.changePct ?? 0) >= 0
  const gradientId = `spark-${metal}`

  return (
    <article className="metal-card" data-metal={metal}>
      <div className="metal-card-head">
        <div className="metal-card-title">
          <MetalBadge metal={metal} size={34} />
          <div>
            <strong>{meta.label}</strong>
            <span>{meta.symbol} · {sourceLabel ?? 'Spot'}</span>
          </div>
        </div>
        <span
          className={`change-pill ${display?.changePct === undefined ? 'flat' : positive ? 'positive' : 'negative'}`}
        >
          {display?.changePct === undefined ? (
            '–'
          ) : (
            <>
              {positive ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
              {formatPercent(display.changePct, { sign: false })}
            </>
          )}
        </span>
      </div>

      <div className="metal-card-price">
        <strong>{formatMoney(display?.perGram, currency, { maximumFractionDigits: 2 })}</strong>
        <span>pro Gramm</span>
      </div>

      <div className="metal-card-sub">
        <span>
          {formatMoney(display?.perOz, currency)} / Feinunze
        </span>
        <span className="metal-card-ounce">
          {(display ? display.perOz / TROY_OUNCE_GRAMS : 0) > 0 ? '1 oz = 31,1035 g' : ''}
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
        <span>{quote ? `Stand ${quote.date.split('-').reverse().join('.')}` : 'Keine Kursdaten'}</span>
        <span className={positive ? 'positive' : 'negative'}>
          {display?.changeAbs !== undefined
            ? `${formatMoney(display.changeAbs, currency, { sign: true })} heute`
            : ''}
        </span>
      </div>
    </article>
  )
}
