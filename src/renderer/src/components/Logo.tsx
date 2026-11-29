import { useId } from 'react'

export function Logo({
  size = 32,
  wordmark = false,
  className
}: {
  size?: number
  wordmark?: boolean
  className?: string
}): React.JSX.Element {
  const gradientId = useId().replaceAll(':', '')
  return (
    <span className={`logo ${className ?? ''}`} style={{ '--logo-size': `${size}px` } as React.CSSProperties}>
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f6e3a8" />
            <stop offset="45%" stopColor="#d7b25c" />
            <stop offset="100%" stopColor="#9a7424" />
          </linearGradient>
        </defs>
        <rect width="40" height="40" rx="11" fill="rgba(255,255,255,0.04)" />
        <g fill={`url(#${gradientId})`}>
          <path d="M9 12.4 20.2 8l11.1 4.4-11.1 4.4L9 12.4Z" opacity="0.95" />
          <path d="M9 19.4 20.2 15l11.1 4.4-11.1 4.4L9 19.4Z" opacity="0.8" />
          <path d="M9 26.4 20.2 22l11.1 4.4-11.1 4.4L9 26.4Z" opacity="0.62" />
        </g>
        <path
          d="M9 12.4 20.2 8l11.1 4.4-11.1 4.4L9 12.4Z"
          fill="none"
          stroke="rgba(255,255,255,0.25)"
          strokeWidth="0.8"
        />
      </svg>
      {wordmark && <span className="logo-word">value</span>}
    </span>
  )
}
