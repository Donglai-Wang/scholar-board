// Motion primitives: the agent dot, kinetic text, camera and paper background. All beat-aware.
import type { CSSProperties, ReactNode } from 'react'
import { interpolate, useCurrentFrame } from 'remotion'
import { C, FONT } from '../theme'
import { ease, FPS, pulseAt, springAt } from '../beat'

// ---------- background ----------

/** Warm paper with a faint dot grid that breathes on the beat. */
export function Paper({ t, grid = true, color = C.bg, children }: { t: number; grid?: boolean; color?: string; children?: ReactNode }): ReactNode {
  const { p, down } = pulseAt(t, 5)
  const o = 0.42 + 0.25 * p + 0.25 * down
  return (
    <div style={{ position: 'absolute', inset: 0, background: color, overflow: 'hidden' }}>
      {grid && (
        <div
          style={{
            position: 'absolute',
            inset: -40,
            backgroundImage: `radial-gradient(${C.lineStrong} 1.6px, transparent 1.7px)`,
            backgroundSize: '36px 36px',
            opacity: o,
            transform: `scale(${1 + 0.006 * down})`
          }}
        />
      )}
      {children}
    </div>
  )
}

/** Camera: scales/moves its content around the frame centre. */
export function Cam({ s = 1, x = 0, y = 0, r = 0, blur = 0, children, style }: { s?: number; x?: number; y?: number; r?: number; blur?: number; children: ReactNode; style?: CSSProperties }): ReactNode {
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        transform: `translate(${x}px, ${y}px) scale(${s}) rotate(${r}deg)`,
        transformOrigin: '50% 50%',
        filter: blur ? `blur(${blur}px)` : undefined,
        ...style
      }}
    >
      {children}
    </div>
  )
}

/** Small punch-in on every downbeat (and a lighter one on other beats). */
export const punch = (t: number, amt = 0.012): number => {
  const { p, down } = pulseAt(t, 9)
  return 1 + amt * (down * 1.6 + p * 0.4)
}

// ---------- the agent dot ----------

export type DotKey = { at: number; x: number; y: number; r?: number; arc?: number; mode?: 'dot' | 'think' | 'hide' }

function dotAt(frame: number, keys: DotKey[]): { x: number; y: number; r: number; mode: DotKey['mode'] } {
  if (frame <= keys[0].at) return { x: keys[0].x, y: keys[0].y, r: keys[0].r ?? 18, mode: keys[0].mode ?? 'dot' }
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i]
    const b = keys[i + 1]
    if (frame <= b.at) {
      const p = ease((frame - a.at) / Math.max(1, b.at - a.at))
      const dx = b.x - a.x
      const dy = b.y - a.y
      const len = Math.hypot(dx, dy) || 1
      const arc = (b.arc ?? 0.18) * len * Math.sin(Math.PI * p)
      return {
        x: a.x + dx * p + (-dy / len) * arc,
        y: a.y + dy * p + (dx / len) * arc,
        r: (a.r ?? 18) + ((b.r ?? a.r ?? 18) - (a.r ?? 18)) * p,
        mode: p < 0.5 ? a.mode ?? 'dot' : b.mode ?? 'dot'
      }
    }
  }
  const z = keys[keys.length - 1]
  return { x: z.x, y: z.y, r: z.r ?? 18, mode: z.mode ?? 'dot' }
}

/** The terracotta dot from the "S." logo, acting as Scholar AI. Squashes along its motion, bounces on beats. */
export function Dot({ keys, t, color = C.accent }: { keys: DotKey[]; t: number; color?: string }): ReactNode {
  const frame = useCurrentFrame()
  const s0 = dotAt(frame - 1, keys)
  const s1 = dotAt(frame, keys)
  if (s1.mode === 'hide') return null
  const vx = s1.x - s0.x
  const vy = s1.y - s0.y
  const speed = Math.hypot(vx, vy)
  const stretch = Math.min(0.9, speed / 55)
  const angle = (Math.atan2(vy, vx) * 180) / Math.PI
  const { p } = pulseAt(t, 8)
  const idle = speed < 1 ? 0.16 * p : 0
  const r = s1.r
  if (s1.mode === 'think') {
    return (
      <div style={{ position: 'absolute', left: s1.x, top: s1.y, transform: 'translate(-50%, -50%)', display: 'flex', gap: r * 0.55 }}>
        {[0, 1, 2].map((i) => {
          const ph = (frame / FPS) * 5.2 - i * 0.7
          const up = Math.max(0, Math.sin(ph))
          return <div key={i} style={{ width: r * 0.95, height: r * 0.95, borderRadius: r, background: color, opacity: 0.45 + 0.55 * up, transform: `translateY(${-up * r * 0.6}px)` }} />
        })}
      </div>
    )
  }
  return (
    <div
      style={{
        position: 'absolute',
        left: s1.x,
        top: s1.y,
        width: r * 2,
        height: r * 2,
        marginLeft: -r,
        marginTop: -r,
        borderRadius: '50%',
        background: color,
        transform: `rotate(${angle}deg) scale(${(1 + stretch) * (1 + idle)}, ${(1 / (1 + stretch * 0.8)) * (1 + idle)})`,
        boxShadow: `0 ${4 + r * 0.25}px ${10 + r * 0.6}px ${color}40`
      }}
    />
  )
}

/** Expanding selection ring, used when the dot "circles" a word. */
export function Ring({ at, x, y, w, h, color = C.accent }: { at: number; x: number; y: number; w: number; h: number; color?: string }): ReactNode {
  const frame = useCurrentFrame()
  const s = springAt(frame, at, { damping: 14, stiffness: 160 })
  if (frame < at) return null
  const draw = interpolate(frame, [at, at + 14], [0, 1], { extrapolateRight: 'clamp' })
  const perim = 2 * (w + h)
  return (
    <svg style={{ position: 'absolute', left: x - w / 2 - 12, top: y - h / 2 - 10, overflow: 'visible' }} width={w + 24} height={h + 20}>
      <rect
        x={2}
        y={2}
        width={w + 20}
        height={h + 16}
        rx={(h + 16) / 2}
        fill={`${color}14`}
        stroke={color}
        strokeWidth={3}
        strokeDasharray={perim + 40}
        strokeDashoffset={(1 - draw) * (perim + 40)}
        style={{ transformOrigin: 'center', transform: `scale(${0.85 + 0.15 * s})` }}
      />
    </svg>
  )
}

// ---------- text ----------

/** Characters spring in one after another (stagger in frames). */
export function Pop({
  text,
  at,
  stagger = 2,
  size = 64,
  weight = 700,
  color = C.ink,
  font = FONT.sans,
  lift = 46,
  style,
  spin = 6
}: {
  text: string
  at: number
  stagger?: number
  size?: number
  weight?: number
  color?: string
  font?: string
  lift?: number
  style?: CSSProperties
  spin?: number
}): ReactNode {
  const frame = useCurrentFrame()
  return (
    <span style={{ display: 'inline-flex', whiteSpace: 'pre', fontFamily: font, fontSize: size, fontWeight: weight, color, letterSpacing: size > 60 ? '-0.02em' : '-0.01em', ...style }}>
      {[...text].map((ch, i) => {
        const s = springAt(frame, at + i * stagger, { damping: 11, stiffness: 210, mass: 0.55 })
        return (
          <span
            key={i}
            style={{
              display: 'inline-block',
              opacity: Math.min(1, s * 2.2),
              transform: `translateY(${(1 - s) * lift}px) scale(${0.55 + 0.45 * s}) rotate(${(1 - s) * (i % 2 ? spin : -spin)}deg)`
            }}
          >
            {ch}
          </span>
        )
      })}
    </span>
  )
}

/** Typewriter with a blinking caret. cps = characters per second. */
export function Type({ text, at, cps = 16, size = 40, weight = 500, color = C.ink, caret = true, font = FONT.sans, until }: { text: string; at: number; cps?: number; size?: number; weight?: number; color?: string; caret?: boolean; font?: string; until?: number }): ReactNode {
  const frame = useCurrentFrame()
  const n = Math.max(0, Math.min(text.length, Math.floor(((frame - at) / FPS) * cps)))
  const blinkOn = Math.floor(frame / 16) % 2 === 0 || (n > 0 && n < text.length)
  const showCaret = caret && (until === undefined || frame < until)
  return (
    <span style={{ fontFamily: font, fontSize: size, fontWeight: weight, color, whiteSpace: 'pre', letterSpacing: '-0.01em' }}>
      {text.slice(0, n)}
      {showCaret && <span style={{ display: 'inline-block', width: Math.max(2, size * 0.06), height: size * 1.05, marginLeft: 2, verticalAlign: '-0.16em', background: C.ink, opacity: blinkOn ? 1 : 0 }} />}
    </span>
  )
}

/** Highlighter swipe behind text. */
export function Mark({ at, children, color = C.accentSoft, dur = 10 }: { at: number; children: ReactNode; color?: string; dur?: number }): ReactNode {
  const frame = useCurrentFrame()
  const w = interpolate(frame, [at, at + dur], [0, 100], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
  return (
    <span style={{ position: 'relative', display: 'inline-block' }}>
      <span style={{ position: 'absolute', left: '-0.12em', right: '-0.12em', top: '18%', bottom: '4%', background: color, borderRadius: 8, clipPath: `inset(0 ${100 - w}% 0 0)`, zIndex: 0 }} />
      <span style={{ position: 'relative' }}>{children}</span>
    </span>
  )
}

/** Scales its child in with a springy overshoot at `at`, optionally out at `out`. */
export function In({ at, out, children, from = 0.6, y = 30, style, dur = 10 }: { at: number; out?: number; children: ReactNode; from?: number; y?: number; style?: CSSProperties; dur?: number }): ReactNode {
  const frame = useCurrentFrame()
  if (frame < at) return null
  const s = springAt(frame, at, { damping: 12, stiffness: 190, mass: 0.6 })
  const o = out !== undefined ? 1 - Math.min(1, Math.max(0, (frame - out) / dur)) : 1
  if (o <= 0) return null
  return <div style={{ opacity: Math.min(1, s * 2) * o, transform: `translateY(${(1 - s) * y + (1 - o) * -20}px) scale(${from + (1 - from) * s})`, ...style }}>{children}</div>
}

/** Count up a number between two frames. */
export function useCount(from: number, to: number, a: number, b: number, digits = 0): string {
  const frame = useCurrentFrame()
  const v = interpolate(frame, [a, b], [from, to], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (x) => 1 - Math.pow(1 - x, 3) })
  return v.toFixed(digits)
}
