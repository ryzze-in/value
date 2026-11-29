import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { METAL_META } from '@shared/types'
import type { PortfolioSummary } from '@shared/valuation'
import { formatGrams, formatMoney, formatPercent } from '../lib/format'
import { useI18n } from '../lib/useI18n'

export function AllocationCard({ summary }: { summary: PortfolioSummary }): React.JSX.Element {
  const { t } = useI18n()
  const hasData = summary.allocations.length > 0
  return (
    <section className="allocation-card">
      <div className="card-heading">
        <div>
          <span className="eyebrow">{t('allocation.eyebrow')}</span>
          <h3>{t('allocation.title')}</h3>
        </div>
        <span className="card-heading-meta">{formatGrams(summary.fineWeightTotal)}</span>
      </div>

      <div className="allocation-body">
        <div className="donut-wrap">
          {hasData ? (
            <>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={summary.allocations}
                    dataKey="value"
                    nameKey="metal"
                    cx="50%"
                    cy="50%"
                    innerRadius="68%"
                    outerRadius="94%"
                    paddingAngle={2.5}
                    stroke="none"
                    isAnimationActive={false}
                  >
                    {summary.allocations.map((entry) => (
                      <Cell key={entry.metal} fill={METAL_META[entry.metal].color} />
                    ))}
                  </Pie>
                  <Tooltip
                    cursor={false}
                    formatter={(value) => formatMoney(Number(value), summary.quoteCurrency)}
                    contentStyle={{
                      background: 'var(--surface-raised)',
                      border: '1px solid var(--border-strong)',
                      borderRadius: 10,
                      color: 'var(--text)',
                      fontSize: 12
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="donut-center">
                <span>{t('allocation.value')}</span>
                <strong>{formatMoney(summary.currentValue, summary.quoteCurrency)}</strong>
              </div>
            </>
          ) : (
            <div className="donut-empty">{t('allocation.empty')}</div>
          )}
        </div>

        <div className="allocation-legend">
          {hasData ? (
            summary.allocations.map((entry) => (
              <div className="allocation-row" key={entry.metal}>
                <span
                  className="allocation-dot"
                  style={{ background: METAL_META[entry.metal].color }}
                />
                <span className="allocation-name">{t(`metal.${entry.metal}`)}</span>
                <span className="allocation-pct">{formatPercent(entry.pct, { digits: 1 })}</span>
                <span className="allocation-value">
                  {formatMoney(entry.value, summary.quoteCurrency)}
                </span>
                <span className="allocation-grams">{formatGrams(entry.grams)}</span>
              </div>
            ))
          ) : (
            <p className="muted small">{t('allocation.hint')}</p>
          )}
        </div>
      </div>
    </section>
  )
}
