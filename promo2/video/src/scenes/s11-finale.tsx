// 11 · Finale: the busywork ticks itself off, only "□ 学习" is left → 杂事交给它，学习留给你。
// The empty box then becomes the app icon (fills with ink, the S pops in, the dot lands) → end card.
import type { ReactNode } from 'react'
import { Check, Monitor } from 'lucide-react'
import { interpolate, useCurrentFrame } from 'remotion'
import { ease, FPS, lb, pulseAt, ramp, springAt } from '../beat'
import { T } from '../content'
import { Cam, In, Paper, Pop } from '../kit/motion'
import { Headline } from '../kit/text'
import { C, FONT, SHADOW } from '../theme'

const ROW_H = 92
const LIST = { x: 640, y: 330 }

export function Finale({ start }: { start: number }): ReactNode {
  const frame = useCurrentFrame()
  const t = start + frame / FPS
  const { p } = pulseAt(t, 7)
  const tickAt = (i: number): number => lb(2.5 + i * 0.5)
  const clear = springAt(frame, lb(7), { damping: 16, stiffness: 150 })
  const focus = ease(ramp(frame, lb(8), lb(10)))
  const fill = springAt(frame, lb(13), { damping: 14, stiffness: 160 })
  const toIcon = springAt(frame, lb(16), { damping: 16, stiffness: 120 })
  // the study box: from its list slot → centre, big → icon on the left of the wordmark
  const slot = { x: LIST.x + 30, y: LIST.y + 6 * ROW_H + 30 }
  const centre = { x: 960 - 210, y: 470 }
  const iconPos = { x: 560, y: 420 }
  const boxX = slot.x + (centre.x - slot.x) * focus + (iconPos.x - centre.x) * toIcon
  const boxY = slot.y + (centre.y - slot.y) * focus + (iconPos.y - centre.y) * toIcon
  const boxS = 46 + (150 - 46) * focus + (200 - 150) * toIcon
  const labelO = 1 - Math.min(1, Math.max(0, (frame - lb(12.5)) / 14))
  const dotIn = springAt(frame, lb(14.5), { damping: 8, stiffness: 220 })
  const dotFrom = { x: boxX + boxS * 0.75, y: boxY - 420 }
  const dotTo = { x: boxX + boxS * 0.76, y: boxY + boxS * 0.74 }

  return (
    <Paper t={t}>
      <Cam s={1 + 0.01 * p * (frame < lb(13) ? 1 : 0.4)}>
        <Headline text={T.end1} at={0} out={lb(7)} y={150} size={100} serif />
        {/* chores */}
        <div style={{ position: 'absolute', left: LIST.x, top: LIST.y, opacity: 1 - clear, transform: `translateY(${-clear * 90}px)` }}>
          {T.chores.map((c, i) => {
            const inAt = lb(0.5 + i * 0.25)
            const s = springAt(frame, inAt, { damping: 11, stiffness: 220 })
            const tk = springAt(frame, tickAt(i), { damping: 8, stiffness: 300 })
            const done = frame >= tickAt(i)
            if (frame < inAt) return null
            return (
              <div key={c} style={{ display: 'flex', alignItems: 'center', gap: 28, height: ROW_H, fontFamily: FONT.sans, fontSize: 46, fontWeight: 600, color: done ? C.ink3 : C.ink, transform: `translateX(${(1 - s) * 80}px)`, opacity: Math.min(1, s * 2) }}>
                <span style={{ width: 46, height: 46, borderRadius: 11, border: `3px solid ${done ? C.accent : C.lineStrong}`, background: done ? C.accent : C.raised, display: 'grid', placeItems: 'center', transform: `scale(${done ? 0.8 + 0.2 * tk : 1})` }}>{done && <Check size={32} color="#fff" strokeWidth={3.4} />}</span>
                <span style={{ position: 'relative' }}>
                  {c}
                  <span style={{ position: 'absolute', left: -4, top: '52%', height: 4, borderRadius: 2, background: C.ink3, width: done ? `calc((100% + 8px) * ${Math.min(1, tk)})` : 0 }} />
                </span>
              </div>
            )
          })}
        </div>
        {/* the study box (becomes the app icon) */}
        <div
          style={{
            position: 'absolute',
            left: boxX,
            top: boxY,
            width: boxS,
            height: boxS,
            borderRadius: boxS * 0.24,
            border: `${Math.max(3, boxS * 0.045 * (1 - fill))}px solid ${frame < lb(8) ? C.lineStrong : C.ink}`,
            background: fill > 0 ? `color-mix(in srgb, ${C.ink} ${Math.min(100, Math.max(0, fill * 100))}%, ${C.raised})` : C.raised,
            boxShadow: fill > 0.5 ? SHADOW : 'none',
            transform: `scale(${1 + (frame >= lb(8) && frame < lb(13) ? 0.03 * p : 0)})`,
            opacity: frame < lb(1.5) ? 0 : 1
          }}
        >
          {frame >= lb(14) && (
            <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
              <Pop text="S" at={lb(14)} size={boxS * 0.72} weight={500} font={FONT.serif} color="#F4F1EA" lift={boxS * 0.3} spin={8} />
            </div>
          )}
        </div>
        {/* "学习" label beside the box */}
        {frame >= lb(1.5) && labelO > 0 && (
          <div style={{ position: 'absolute', left: boxX + boxS + boxS * 0.4, top: boxY + boxS / 2, transform: 'translateY(-50%)', fontFamily: FONT.sans, fontSize: 46 + (150 - 46) * focus * 0.9, fontWeight: 700, color: C.ink, opacity: labelO, whiteSpace: 'nowrap' }}>{T.study}</div>
        )}
        {frame >= lb(10) && frame < lb(16.5) && <Headline text={T.end2} at={lb(10)} out={lb(15.5)} y={720} size={100} serif accent="学习" />}
        {/* the dot lands in the icon */}
        {frame >= lb(14.5) && (
          <div
            style={{
              position: 'absolute',
              left: dotFrom.x + (dotTo.x - dotFrom.x) * Math.min(1, dotIn),
              top: dotFrom.y + (dotTo.y - dotFrom.y) * Math.min(1.08, dotIn),
              width: boxS * 0.17,
              height: boxS * 0.17,
              marginLeft: -boxS * 0.085,
              marginTop: -boxS * 0.085,
              borderRadius: '50%',
              background: C.accent,
              transform: `scale(${1 + 0.12 * p})`
            }}
          />
        )}
        {/* end card */}
        {frame >= lb(16.5) && (
          <div style={{ position: 'absolute', left: iconPos.x + 250, top: 418, fontFamily: FONT.sans }}>
            <Pop text={T.brand} at={lb(16.5)} size={104} weight={700} stagger={2} lift={50} />
            <div style={{ marginTop: 6, height: 60 }}>{frame >= lb(18) && <Pop text={T.tagline} at={lb(18)} size={44} weight={500} color={C.ink2} stagger={2} lift={24} spin={0} />}</div>
          </div>
        )}
        <In at={lb(20)} y={20} style={{ position: 'absolute', left: 0, right: 0, top: 790, textAlign: 'center', fontFamily: FONT.sans }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 22, fontSize: 30, color: C.ink2 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
              <Monitor size={28} /> Windows · macOS
            </span>
            <span style={{ color: C.lineStrong }}>|</span>
            <span style={{ fontWeight: 600, color: C.ink }}>{T.url}</span>
          </div>
          <div style={{ marginTop: 16, fontSize: 22, color: C.ink3 }}>苏州北美国际高级中学 · 第一届 AI 智能体设计大赛参赛作品</div>
        </In>
        {/* final flash ring */}
        {frame >= lb(15) && frame < lb(15) + 36 && (
          <div style={{ position: 'absolute', left: dotTo.x, top: dotTo.y, width: (frame - lb(15)) * 30, height: (frame - lb(15)) * 30, transform: 'translate(-50%, -50%)', borderRadius: '50%', border: `5px solid ${C.accent}`, opacity: interpolate(frame - lb(15), [0, 36], [0.8, 0]) }} />
        )}
      </Cam>
    </Paper>
  )
}
