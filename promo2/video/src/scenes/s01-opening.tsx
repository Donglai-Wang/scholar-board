// 1 · Opening: you ask a generic AI to compute your GPA; it answers with a pile of questions
// that collapses into a stretching dotted line → "它不认识你。"
import type { ReactNode } from 'react'
import { useCurrentFrame } from 'remotion'
import { BEAT, FPS, lb, pulseAt, springAt } from '../beat'
import { T } from '../content'
import { Cam, Paper, Pop, Type } from '../kit/motion'
import { estW } from '../kit/text'
import { C, FONT, SHADOW_SM } from '../theme'

export function Opening({ start }: { start: number }): ReactNode {
  const frame = useCurrentFrame()
  const t = start + frame / FPS
  const { p } = pulseAt(t, 6)
  const typeAt = lb(4)
  const cps = T.ask.length / (4 * BEAT)
  const sendAt = lb(9)
  const replyAt = lb(11)
  const clearAt = lb(23)
  const bigAt = lb(24)

  // the user's message flies from the input up into a bubble
  const sent = springAt(frame, sendAt, { damping: 15, stiffness: 150 })
  const cleared = springAt(frame, clearAt, { damping: 18, stiffness: 240 })

  // questions pop faster and faster, wrapping under the reply
  const qTimes = [12, 13, 14, 14.75, 15.5, 16, 16.5]
  const qSize = 30
  let x = 0
  let row = 0
  const placed = T.questions.map((q, i) => {
    const w = estW(q, qSize) + 40
    if (x + w > 980) {
      x = 0
      row++
    }
    const pos = { x, y: row * 64 }
    x += w + 14
    return { q, w, ...pos, at: lb(qTimes[i]) }
  })
  const last = placed[placed.length - 1]
  // dotted line: grows from the last chip toward the right edge on sixteenth notes
  const dotsFrom = lb(17)
  const nDots = frame < dotsFrom ? 0 : Math.floor(((frame - dotsFrom) / FPS / BEAT) * 4)
  const panX = frame < dotsFrom ? 0 : -Math.min(700, ((frame - dotsFrom) / FPS / BEAT) * 120)

  const caretOn = frame < typeAt ? (((t / BEAT) % 1) < 0.55 ? 1 : 0) : 1

  return (
    <Paper t={t}>
      {frame < bigAt && (
        <Cam s={(1.12 + 0.04 * Math.min(1, frame / lb(24))) * (1 - cleared * 0.25)} x={panX * (1 - cleared)} style={{ opacity: 1 - cleared }}>
          {/* user's bubble */}
          {frame >= sendAt && (
            <div
              style={{
                position: 'absolute',
                right: 480,
                top: 560 - sent * 300,
                padding: '20px 30px',
                borderRadius: 30,
                background: C.ink,
                color: '#fff',
                fontFamily: FONT.sans,
                fontSize: 34,
                fontWeight: 500,
                transform: `scale(${0.7 + 0.3 * sent})`,
                transformOrigin: 'right center'
              }}
            >
              {T.ask}
            </div>
          )}
          {/* reply */}
          {frame >= replyAt && (
            <div style={{ position: 'absolute', left: 470, top: 360 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <div style={{ width: 52, height: 52, borderRadius: 14, border: `2px solid ${C.lineStrong}`, display: 'grid', placeItems: 'center', fontFamily: FONT.sans, fontSize: 24, fontWeight: 700, color: C.ink3 }}>AI</div>
                <Pop text={T.reply} at={replyAt} size={36} weight={600} color={C.ink} stagger={1} />
              </div>
              <div style={{ position: 'relative', marginTop: 26, height: 300, width: 1000 }}>
                {placed.map((c, i) => {
                  const s = springAt(frame, c.at, { damping: 10, stiffness: 230 })
                  if (frame < c.at) return null
                  const wob = (1 - s) * (i % 2 ? 8 : -8)
                  return (
                    <div
                      key={i}
                      style={{
                        position: 'absolute',
                        left: c.x,
                        top: c.y,
                        height: 50,
                        padding: '0 20px',
                        borderRadius: 25,
                        background: '#fff',
                        border: `1.5px solid ${C.line}`,
                        boxShadow: SHADOW_SM,
                        display: 'flex',
                        alignItems: 'center',
                        whiteSpace: 'nowrap',
                        fontFamily: FONT.sans,
                        fontSize: qSize,
                        color: C.ink2,
                        transform: `scale(${(0.4 + 0.6 * s) * (1 + 0.05 * p)}) rotate(${wob}deg)`,
                        opacity: Math.min(1, s * 2)
                      }}
                    >
                      {c.q}
                    </div>
                  )
                })}
                {/* stretching dotted line */}
                {Array.from({ length: Math.min(nDots, 90) }, (_, i) => (
                  <div
                    key={`d${i}`}
                    style={{
                      position: 'absolute',
                      left: last.x + last.w + 24 + i * 24,
                      top: last.y + 21,
                      width: 9,
                      height: 9,
                      borderRadius: 9,
                      background: C.ink,
                      opacity: 0.85
                    }}
                  />
                ))}
              </div>
            </div>
          )}
          {/* input */}
          <div
            style={{
              position: 'absolute',
              left: 470,
              top: 640 + sent * 160,
              width: 980,
              height: 96,
              borderRadius: 48,
              background: '#fff',
              border: `1.5px solid ${C.line}`,
              boxShadow: SHADOW_SM,
              display: 'flex',
              alignItems: 'center',
              padding: '0 40px',
              opacity: 1 - sent * 0.7,
              transform: `scale(${1 + 0.015 * p * (frame < typeAt ? 1 : 0)})`
            }}
          >
            {frame < sendAt ? (
              frame < typeAt ? (
                <span style={{ display: 'inline-block', width: 3, height: 40, background: C.ink, opacity: caretOn }} />
              ) : (
                <Type text={T.ask} at={typeAt} cps={cps} size={36} weight={500} />
              )
            ) : (
              <span style={{ fontFamily: FONT.sans, fontSize: 32, color: C.ink3 }}>问点什么…</span>
            )}
          </div>
        </Cam>
      )}
      {frame >= bigAt && (
        <Cam x={(frame - bigAt < 8 ? Math.sin(frame * 2.4) * (8 - (frame - bigAt)) : 0)}>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 430, textAlign: 'center' }}>
            <Pop text="它不认识" at={bigAt} size={150} weight={700} font={FONT.serif} stagger={3} lift={90} />
            <Pop text="你" at={bigAt + 12} size={150} weight={700} font={FONT.serif} color={C.accent} stagger={3} lift={90} spin={14} />
            <Pop text="。" at={bigAt + 15} size={150} weight={700} font={FONT.serif} stagger={3} lift={90} />
          </div>
        </Cam>
      )}
    </Paper>
  )
}
