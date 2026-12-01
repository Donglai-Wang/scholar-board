// 3 · The scattered chips are sucked into one pill → a dot → "S." → Scholar Board (on the drop).
import type { ReactNode } from 'react'
import { useCurrentFrame } from 'remotion'
import { FPS, lb, pulseAt, springAt } from '../beat'
import { T } from '../content'
import { Cam, Paper, Pop, punch } from '../kit/motion'
import { Tag } from '../kit/ui'
import { C, FONT } from '../theme'

const FROM = [
  { x: -560, y: -300, r: -24 },
  { x: 520, y: -280, r: 18 },
  { x: -470, y: 300, r: 16 },
  { x: 600, y: 260, r: -20 }
]

export function Logo({ start }: { start: number }): ReactNode {
  const frame = useCurrentFrame()
  const t = start + frame / FPS
  const { p } = pulseAt(t, 8)
  const suck = springAt(frame, 0, { damping: 16, stiffness: 120 })
  const merged = frame >= lb(1.5)
  const pill = springAt(frame, lb(1.5), { damping: 14, stiffness: 200 })
  const shrink = springAt(frame, lb(2.5), { damping: 14, stiffness: 220 })
  const landAt = lb(4)
  const land = springAt(frame, landAt, { damping: 9, stiffness: 240 })
  const slide = springAt(frame, lb(5), { damping: 15, stiffness: 140 })

  // the logo group: "S" + dot, shifts left when the wordmark arrives
  const groupX = 960 - slide * 330
  const sX = groupX - 40
  const dotHome = { x: sX + 118, y: 640 }
  // dot path: from the centre (after shrinking) up in an arc onto the S
  const jp = Math.min(1, Math.max(0, (frame - lb(3)) / (landAt - lb(3))))
  const dotX = frame < lb(3) ? 960 : 960 + (dotHome.x - 960) * jp
  const dotY = frame < lb(3) ? 540 : 540 + (dotHome.y - 540) * jp - Math.sin(Math.PI * jp) * 260
  const squash = frame >= landAt ? 1 + 0.5 * (1 - land) : 1

  return (
    <Paper t={t}>
      <Cam s={punch(t, 0.02)}>
        {/* chips converge */}
        {!merged &&
          T.places.map((pl, k) => {
            const f0 = FROM[k]
            return (
              <div key={pl} style={{ position: 'absolute', left: 960, top: 540, transform: `translate(-50%, -50%) translate(${f0.x * (1 - suck)}px, ${f0.y * (1 - suck)}px) rotate(${f0.r * (1 - suck) + suck * 90 * (k % 2 ? 1 : -1)}deg) scale(${1 - 0.35 * suck})` }}>
                <Tag tone="neutral" k={1.75}>
                  {pl}
                </Tag>
              </div>
            )
          })}
        {/* pill → dot */}
        {merged && frame < lb(3) && (
          <div
            style={{
              position: 'absolute',
              left: 960,
              top: 540,
              width: 300 * pill * (1 - shrink) + 52 * shrink,
              height: 70 * (1 - shrink) + 52 * shrink,
              borderRadius: 60,
              background: shrink > 0.3 ? C.accent : C.ink,
              transform: 'translate(-50%, -50%)'
            }}
          />
        )}
        {/* the S */}
        {frame >= landAt - 4 && (
          <div style={{ position: 'absolute', left: sX - 120, top: 360, width: 240, textAlign: 'center' }}>
            <Pop text="S" at={landAt - 4} size={330} weight={500} font={FONT.serif} lift={120} spin={10} stagger={1} />
          </div>
        )}
        {/* dot */}
        {frame >= lb(3) - 1 && (
          <div
            style={{
              position: 'absolute',
              left: frame >= landAt ? dotHome.x : dotX,
              top: frame >= landAt ? dotHome.y : dotY,
              width: 52,
              height: 52,
              marginLeft: -26,
              marginTop: -26,
              borderRadius: 52,
              background: C.accent,
              transform: `scale(${squash * (1 + 0.15 * p)}, ${(1 / squash) * (1 + 0.15 * p)})`
            }}
          />
        )}
        {/* shockwave on landing */}
        {frame >= landAt && frame < landAt + 40 && (
          <div
            style={{
              position: 'absolute',
              left: dotHome.x,
              top: dotHome.y,
              width: 40 + (frame - landAt) * 26,
              height: 40 + (frame - landAt) * 26,
              transform: 'translate(-50%, -50%)',
              borderRadius: '50%',
              border: `${Math.max(1, 6 - (frame - landAt) * 0.15)}px solid ${C.accent}`,
              opacity: 1 - (frame - landAt) / 40
            }}
          />
        )}
        {/* wordmark */}
        {frame >= lb(5) && (
          <div style={{ position: 'absolute', left: groupX + 150, top: 452, opacity: Math.min(1, slide * 2) }}>
            <Pop text={T.brand} at={lb(5)} size={132} weight={700} stagger={2} lift={60} />
          </div>
        )}
      </Cam>
    </Paper>
  )
}
