// 10 · Feature wall: twelve features pop in on eighth notes, then the platforms line.
import type { ReactNode } from 'react'
import { Camera, Crosshair, Landmark, Laptop, Map, Microscope, Moon, Network, PenLine, Sparkles, SunMedium, Target, Wand2, type LucideIcon } from 'lucide-react'
import { useCurrentFrame } from 'remotion'
import { FPS, lb, pulseAt, springAt } from '../beat'
import { T } from '../content'
import { Cam, In, Paper, punch } from '../kit/motion'
import { C, FONT, SHADOW } from '../theme'

const ICONS: LucideIcon[] = [SunMedium, Crosshair, Wand2, Camera, Network, Target, Microscope, Sparkles, Landmark, Map, PenLine, Moon]

export function Features({ start }: { start: number }): ReactNode {
  const frame = useCurrentFrame()
  const t = start + frame / FPS
  const { p, index } = pulseAt(t, 8)
  const exit = springAt(frame, lb(11), { damping: 16, stiffness: 160 })
  return (
    <Paper t={t}>
      <Cam s={punch(t, 0.015) * (1 - exit * 0.2)} style={{ opacity: 1 - exit }}>
        <div style={{ position: 'absolute', left: 160, top: 150, width: 1600, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 28 }}>
          {T.features.map((name, i) => {
            const at = lb(i * 0.5)
            const s = springAt(frame, at, { damping: 9, stiffness: 240, mass: 0.5 })
            const I = ICONS[i]
            const col = i % 4
            const row = Math.floor(i / 4)
            const wave = (index + 12) % 4 === col ? p : 0
            const hot = i === 7 // Scholar AI
            if (frame < at) return <div key={name} />
            return (
              <div
                key={name}
                style={{
                  height: 170,
                  borderRadius: 24,
                  background: hot ? C.ink : C.raised,
                  color: hot ? '#fff' : C.ink,
                  border: `1px solid ${C.line}`,
                  boxShadow: SHADOW,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  gap: 18,
                  padding: '0 36px',
                  fontFamily: FONT.sans,
                  fontSize: 38,
                  fontWeight: 700,
                  transform: `translateY(${(1 - s) * 80 - wave * 12}px) scale(${0.5 + 0.5 * s}) rotate(${(1 - s) * (row % 2 ? 8 : -8)}deg)`,
                  opacity: Math.min(1, s * 2)
                }}
              >
                <I size={44} color={hot ? C.accent : C.accent} strokeWidth={2} />
                {name}
              </div>
            )
          })}
        </div>
        <In at={lb(8)} y={30} style={{ position: 'absolute', left: 0, right: 0, top: 830, textAlign: 'center' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 16, height: 86, padding: '0 44px', borderRadius: 43, background: C.accent, color: '#fff', fontFamily: FONT.sans, fontSize: 38, fontWeight: 700, transform: `scale(${1 + 0.05 * p})` }}>
            <Laptop size={36} /> {T.platforms}
          </span>
        </In>
      </Cam>
    </Paper>
  )
}
