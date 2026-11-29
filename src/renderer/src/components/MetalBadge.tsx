import { METAL_META, type Metal } from '@shared/types'

export function MetalBadge({
  metal,
  size = 34
}: {
  metal: Metal
  size?: number
}): React.JSX.Element {
  const meta = METAL_META[metal]
  return (
    <span
      className="metal-badge"
      style={{
        width: size,
        height: size,
        background: meta.gradient,
        fontSize: Math.max(10, Math.round(size * 0.34))
      }}
      title={meta.label}
    >
      {meta.symbol}
    </span>
  )
}
