import { METAL_META, type Metal } from '@shared/types'
import { useI18n } from '../lib/useI18n'

export function MetalBadge({
  metal,
  size = 34
}: {
  metal: Metal
  size?: number
}): React.JSX.Element {
  const meta = METAL_META[metal]
  const { t } = useI18n()
  return (
    <span
      className="metal-badge"
      style={{
        width: size,
        height: size,
        background: meta.gradient,
        fontSize: Math.max(10, Math.round(size * 0.34))
      }}
      title={t(`metal.${metal}`)}
    >
      {meta.symbol}
    </span>
  )
}
