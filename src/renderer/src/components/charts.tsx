import { useState, type ReactNode } from 'react'

// Minimal SVG charts: hairline grid, one accent series, values on hover only.

export function Sparkline({ values, width = 64, height = 18 }: { values: (number | null)[]; width?: number; height?: number }): ReactNode {
  const pts = values.map((v, i) => ({ v, i })).filter((p): p is { v: number; i: number } => p.v !== null)
  if (pts.length < 2) return <span className="text-meta text-fg-3">—</span>
  const min = Math.min(...pts.map((p) => p.v)) - 2
  const max = Math.max(...pts.map((p) => p.v)) + 2
  const x = (i: number): number => (i / Math.max(1, values.length - 1)) * (width - 4) + 2
  const y = (v: number): number => height - 2 - ((v - min) / Math.max(1, max - min)) * (height - 4)
  const d = pts.map((p, k) => `${k ? 'L' : 'M'}${x(p.i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ')
  const last = pts[pts.length - 1]
  return (
    <svg width={width} height={height} className="overflow-visible" aria-hidden>
      <path d={d} fill="none" stroke="var(--text-3)" strokeWidth="1.25" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(last.i)} cy={y(last.v)} r="1.75" fill="var(--text-2)" />
    </svg>
  )
}

export function LineChart({
  points,
  height = 160,
  format = (v: number) => v.toFixed(2),
  domain
}: {
  points: { label: string; value: number | null }[]
  height?: number
  format?: (v: number) => string
  domain?: [number, number]
}): ReactNode {
  const [hover, setHover] = useState<number | null>(null)
  const width = 560
  const pad = { l: 36, r: 12, t: 12, b: 24 }
  const vals = points.map((p) => p.value).filter((v): v is number => v !== null)
  if (!vals.length) return null
  const [lo, hi] = domain ?? [Math.floor(Math.min(...vals) * 10 - 2) / 10, Math.ceil(Math.max(...vals) * 10 + 2) / 10]
  const x = (i: number): number => pad.l + (i / Math.max(1, points.length - 1)) * (width - pad.l - pad.r)
  const y = (v: number): number => pad.t + (1 - (v - lo) / Math.max(0.0001, hi - lo)) * (height - pad.t - pad.b)
  const ticks = [lo, (lo + hi) / 2, hi]
  const path = points
    .map((p, i) => (p.value === null ? null : `${x(i)},${y(p.value)}`))
    .filter(Boolean)
    .map((s, k) => `${k ? 'L' : 'M'}${s}`)
    .join(' ')
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" onMouseLeave={() => setHover(null)}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeWidth="1" />
          <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--text-3)" className="tabular">
            {format(t)}
          </text>
        </g>
      ))}
      {points.map((p, i) => (
        <text key={p.label} x={x(i)} y={height - 6} textAnchor="middle" fontSize="11" fill="var(--text-3)">
          {p.label}
        </text>
      ))}
      <path d={path} fill="none" stroke="var(--accent)" strokeWidth="1.5" strokeLinejoin="round" />
      {points.map((p, i) =>
        p.value === null ? null : (
          <g key={i} onMouseEnter={() => setHover(i)}>
            <rect x={x(i) - 20} y={pad.t} width="40" height={height - pad.t - pad.b} fill="transparent" />
            <circle cx={x(i)} cy={y(p.value)} r={hover === i ? 3.5 : 2.5} fill="var(--bg-raised)" stroke="var(--accent)" strokeWidth="1.5" />
            {hover === i && (
              <text x={x(i)} y={y(p.value) - 10} textAnchor="middle" fontSize="12" fill="var(--text)" fontWeight="600" className="tabular">
                {format(p.value)}
              </text>
            )}
          </g>
        )
      )}
    </svg>
  )
}
