import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts'
import type { Currency } from '@shared/types'
import { downsample, type HistoryPoint } from '@shared/valuation'
import { formatDate, formatMoney, formatMoneyCompact } from '../lib/format'
import { useI18n } from '../lib/useI18n'

interface TooltipPayloadEntry {
  value?: number | string
  dataKey?: string | number
  color?: string
}

function HistoryTooltip({
  active,
  payload,
  label,
  currency,
  t
}: {
  active?: boolean
  payload?: TooltipPayloadEntry[]
  label?: string | number
  currency: Currency
  t: (key: string, vars?: Record<string, string | number>) => string
}): React.JSX.Element | null {
  if (!active || !payload || payload.length === 0) return null
  const value = payload.find((entry) => entry.dataKey === 'value')?.value
  const invested = payload.find((entry) => entry.dataKey === 'invested')?.value
  const date = String(label ?? '')
  return (
    <div className="chart-tooltip">
      <span className="chart-tooltip-date">{formatDate(date)}</span>
      <div>
        <span className="chart-tooltip-dot gold" />
        <span>{t('history.portfolioValue')}</span>
        <strong>{formatMoney(value === undefined ? undefined : Number(value), currency)}</strong>
      </div>
      {invested !== undefined && invested !== null && (
        <div>
          <span className="chart-tooltip-dot muted" />
          <span>{t('history.invested')}</span>
          <strong>{formatMoney(Number(invested), currency)}</strong>
        </div>
      )}
    </div>
  )
}

export function HistoryChart({
  points,
  currency
}: {
  points: HistoryPoint[]
  currency: Currency
}): React.JSX.Element {
  const { t, locale } = useI18n()
  const data = downsample(points, 600)
  const hasInvested = data.some((point) => point.invested !== undefined)

  return (
    <div className="history-chart">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 16, right: 10, left: 0, bottom: 4 }}>
          <defs>
            <linearGradient id="history-gold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#d8b45a" stopOpacity={0.34} />
              <stop offset="70%" stopColor="#d8b45a" stopOpacity={0.06} />
              <stop offset="100%" stopColor="#d8b45a" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--chart-grid)" vertical={false} strokeDasharray="3 6" />
          <XAxis
            dataKey="date"
            tick={{ fill: 'var(--text-faint)', fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            minTickGap={50}
            tickFormatter={(value: string) => {
              const date = new Date(`${value}T12:00:00`)
              return new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit' }).format(
                date
              )
            }}
          />
          <YAxis
            tick={{ fill: 'var(--text-faint)', fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            width={68}
            tickFormatter={(value: number) => formatMoneyCompact(value, currency)}
            domain={['auto', 'auto']}
          />
          <Tooltip
            content={<HistoryTooltip currency={currency} t={t} />}
            cursor={{ stroke: 'var(--border-strong)', strokeDasharray: '4 4' }}
          />
          {hasInvested && (
            <Line
              type="stepAfter"
              dataKey="invested"
              stroke="var(--text-faint)"
              strokeWidth={1.4}
              strokeDasharray="5 5"
              dot={false}
              isAnimationActive={false}
              connectNulls
            />
          )}
          <Area
            type="monotone"
            dataKey="value"
            stroke="#d8b45a"
            strokeWidth={2.2}
            fill="url(#history-gold)"
            dot={false}
            isAnimationActive={false}
            connectNulls
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}
