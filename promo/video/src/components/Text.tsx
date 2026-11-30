import type { CSSProperties, ReactNode } from 'react'
import { ease, prog } from '../lib/anim'
import { useAbsTime } from '../lib/time'
import { C, FONT } from '../theme'

/** One line that rises in with a soft blur (Apple keynote style) and optionally leaves. */
export function Reveal({
  at,
  out,
  children,
  style,
  dy = 26,
  dur = 0.7
}: {
  at: number
  out?: number
  children: ReactNode
  style?: CSSProperties
  dy?: number
  dur?: number
}): ReactNode {
  const t = useAbsTime()
  const p = prog(t, at, dur, ease.out)
  const q = out === undefined ? 0 : prog(t, out, 0.45, ease.inOut)
  const o = p * (1 - q)
  if (o <= 0.001) return null
  return (
    <div
      style={{
        opacity: o,
        transform: `translateY(${(1 - p) * dy - q * 14}px)`,
        filter: `blur(${(1 - p) * 10 + q * 6}px)`,
        willChange: 'transform, opacity, filter',
        ...style
      }}
    >
      {children}
    </div>
  )
}

/** Headline + subline caption. `tone`: day (dark text) or night (light text). */
export function Caption({
  head,
  sub,
  at,
  subAt,
  out,
  tone = 'day',
  align = 'center',
  top = 78,
  left,
  size = 76
}: {
  head: ReactNode
  sub?: ReactNode
  at: number
  subAt?: number
  out?: number
  tone?: 'day' | 'night'
  align?: 'center' | 'left'
  top?: number
  left?: number
  size?: number
}): ReactNode {
  const fg = tone === 'day' ? C.text : C.nightText
  const fg2 = tone === 'day' ? C.text2 : C.nightText2
  return (
    <div
      style={{
        position: 'absolute',
        top,
        left: align === 'center' ? 0 : left ?? 140,
        right: align === 'center' ? 0 : undefined,
        textAlign: align,
        fontFamily: FONT.sans,
        zIndex: 20
      }}
    >
      <Reveal at={at} out={out}>
        <div style={{ fontSize: size, fontWeight: 700, letterSpacing: -0.5, color: fg, lineHeight: 1.15 }}>{head}</div>
      </Reveal>
      {sub && (
        <Reveal at={subAt ?? at + 0.35} out={out}>
          <div style={{ marginTop: 18, fontSize: Math.round(size * 0.5), fontWeight: 500, color: fg2, lineHeight: 1.3 }}>{sub}</div>
        </Reveal>
      )}
    </div>
  )
}
