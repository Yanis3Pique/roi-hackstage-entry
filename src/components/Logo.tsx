import { useId } from 'react'

export function Logo({ size = 20 }: { size?: number }) {
  const id = `lg${useId().replace(/[^\w-]/g, '')}`
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--brand-1, #d9480f)' }} />
          <stop offset=".4" style={{ stopColor: 'var(--brand-2, #f97316)' }} />
          <stop offset=".65" style={{ stopColor: 'var(--brand-3, #f59e0b)' }} />
          <stop offset="1" style={{ stopColor: 'var(--brand-4, #facc15)' }} />
        </linearGradient>
      </defs>
      <g fill={`url(#${id})`}>
        <circle cx="6" cy="6" r="3" /><circle cx="14.2" cy="4.6" r="2.1" /><circle cx="10.2" cy="11" r="2.5" /><circle cx="4.4" cy="14.8" r="1.8" /><circle cx="15" cy="13.8" r="3" />
      </g>
    </svg>
  )
}
