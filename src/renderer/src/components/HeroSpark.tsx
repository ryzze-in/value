import { Area, AreaChart, ResponsiveContainer } from 'recharts'
import { useI18n } from '../lib/useI18n'

export function HeroSpark({
  points
}: {
  points: Array<{ date: string; value: number }>
}): React.JSX.Element {
  const { t } = useI18n()
  if (points.length < 2) {
    return (
      <div className="hero-spark-empty">
        <span>{t('portfolio.trendEmpty')}</span>
      </div>
    )
  }
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={points} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="hero-spark-gold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d8b45a" stopOpacity={0.34} />
            <stop offset="100%" stopColor="#d8b45a" stopOpacity={0} />
          </linearGradient>
        </defs>
        <Area
          type="monotone"
          dataKey="value"
          stroke="#d8b45a"
          strokeWidth={1.8}
          fill="url(#hero-spark-gold)"
          dot={false}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}
