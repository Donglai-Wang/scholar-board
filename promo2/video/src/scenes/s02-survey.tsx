// 2 · Survey: three facts from 27 classmates, each with an avatar and a chip that reacts.
import type { ReactNode } from 'react'
import { Calculator, MessageCircle, X } from 'lucide-react'
import { useCurrentFrame } from 'remotion'
import { FPS, lb, pulseAt, springAt } from '../beat'
import { T } from '../content'
import { Avatar } from '../kit/avatars'
import { Cam, In, Paper, Pop, punch, useCount } from '../kit/motion'
import { Tag } from '../kit/ui'
import { C, FONT } from '../theme'

const ROW_Y = [250, 470, 690]
const SCATTER = [
  { x: -620, y: -360, r: -24 },
  { x: 560, y: -330, r: 18 },
  { x: -520, y: 330, r: 16 },
  { x: 640, y: 300, r: -20 }
]

export function Survey({ start }: { start: number }): ReactNode {
  const frame = useCurrentFrame()
  const t = start + frame / FPS
  const { p } = pulseAt(t, 7)
  const at = [lb(0), lb(8), lb(16)]
  const pct1 = useCount(0, 63, at[0], at[0] + lb(3))
  const pct2 = useCount(0, 41, at[1], at[1] + lb(3))
  const pct3 = useCount(0, 85, at[2], at[2] + lb(3))
  const pcts = [pct1, pct2, pct3]
  const shake = frame >= lb(4) && frame < lb(5) ? Math.sin(frame * 1.7) * 9 * (1 - (frame - lb(4)) / lb(1)) : 0
  const flip = springAt(frame, lb(12), { damping: 10, stiffness: 200 })
  const scatter = springAt(frame, lb(21), { damping: 14, stiffness: 110 })
  const leave = springAt(frame, lb(22.5), { damping: 18, stiffness: 160 })

  const pctStyle = { fontFamily: FONT.sans, fontWeight: 800, fontSize: 108, letterSpacing: '-0.04em', color: C.accent, width: 270, textAlign: 'right' as const, fontVariantNumeric: 'tabular-nums' as const }
  const text = { fontFamily: FONT.sans, fontSize: 50, fontWeight: 600, color: C.ink }

  return (
    <Paper t={t}>
      <Cam s={punch(t, 0.01)} y={-leave * 120} style={{ opacity: 1 - leave * 0.0 }}>
        {[0, 1, 2].map((i) => {
          if (frame < at[i]) return null
          const s = springAt(frame, at[i], { damping: 13, stiffness: 170 })
          const fade = i < 2 && frame > lb(21) ? 1 - 0.75 * scatter : 1
          return (
            <div key={i} style={{ position: 'absolute', left: 200, top: ROW_Y[i], display: 'flex', alignItems: 'center', gap: 34, opacity: Math.min(1, s * 2) * fade, transform: `translateX(${(1 - s) * -160}px)` }}>
              <div style={{ transform: `scale(${0.5 + 0.5 * s})` }}>
                <Avatar kind={([0, 1, 2] as const)[i]} size={118} bob={p * 0.7} mood={i === 2 ? 'worried' : i === 1 ? 'worried' : 'calm'} />
              </div>
              <span style={pctStyle}>{pcts[i]}%</span>
              {i === 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                  <Pop text={T.survey[0].pre} at={at[0] + 4} size={50} weight={600} stagger={2} />
                  <In at={at[0] + lb(1)}>
                    <span style={{ display: 'inline-block', transform: `rotate(${shake}deg) scale(${1 + 0.06 * p})` }}>
                      <Tag tone="warn" k={1.9} icon={Calculator}>
                        {T.survey[0].chip}
                      </Tag>
                    </span>
                  </In>
                </div>
              )}
              {i === 1 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                  <Pop text={T.survey[1].pre} at={at[1] + 4} size={50} weight={600} stagger={2} />
                  <In at={at[1] + lb(1)}>
                    <span style={{ display: 'inline-block', transform: `rotateX(${flip < 0.5 ? flip * 180 : (1 - flip) * 180}deg) scale(${1 + 0.06 * p})` }}>
                      <Tag tone={frame >= lb(12) + 6 ? 'bad' : 'ok'} k={1.9} icon={frame >= lb(12) + 6 ? X : MessageCircle}>
                        {T.survey[1].chip}
                      </Tag>
                    </span>
                  </In>
                  <Pop text={T.survey[1].post} at={at[1] + lb(2)} size={50} weight={600} stagger={2} />
                </div>
              )}
              {i === 2 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                  <Pop text={T.survey[2].pre} at={at[2] + 4} size={50} weight={600} stagger={2} />
                  <div style={{ position: 'relative', width: 760, height: 70 }}>
                    {T.places.map((pl, k) => {
                      const ps = springAt(frame, at[2] + lb(1 + k * 0.5), { damping: 10, stiffness: 220 })
                      if (frame < at[2] + lb(1 + k * 0.5)) return null
                      const offs = [0, 168, 420, 572][k]
                      const sc = SCATTER[k]
                      return (
                        <div
                          key={pl}
                          style={{
                            position: 'absolute',
                            left: offs,
                            top: 4,
                            transform: `translate(${sc.x * scatter}px, ${sc.y * scatter}px) rotate(${sc.r * scatter + (1 - ps) * 12}deg) scale(${(0.5 + 0.5 * ps) * (1 + 0.05 * p)})`,
                            opacity: Math.min(1, ps * 2)
                          }}
                        >
                          <Tag tone="neutral" k={1.75}>
                            {pl}
                          </Tag>
                        </div>
                      )
                    })}
                  </div>
                  <span style={{ ...text, opacity: frame > lb(21) ? 1 - scatter : 1 }}>
                    <Pop text={T.survey[2].post} at={at[2] + lb(3)} size={50} weight={600} stagger={2} />
                  </span>
                </div>
              )}
            </div>
          )
        })}
        {frame >= lb(2) && (
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 74, textAlign: 'center', fontFamily: FONT.sans, fontSize: 24, color: C.ink3, opacity: Math.min(1, (frame - lb(2)) / 20) * (1 - scatter) }}>{T.surveyNote}</div>
        )}
      </Cam>
    </Paper>
  )
}
