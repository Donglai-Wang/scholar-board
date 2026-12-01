// 4 · The dot lands on "东来"; the camera pulls back to the Today page → "它认识你的课。"
import type { ReactNode } from 'react'
import { AlertTriangle, CalendarCheck, Clock } from 'lucide-react'
import { useCurrentFrame } from 'remotion'
import { ease, FPS, lb, pulseAt, ramp, springAt } from '../beat'
import { T, UI } from '../content'
import { Cam, In, Paper, Pop, punch, useCount } from '../kit/motion'
import { Headline } from '../kit/text'
import { BriefItem, Sidebar, Stat, Window } from '../kit/ui'
import { C, FONT } from '../theme'

const WIN = { x: 140, y: 120, w: 1640, h: 880 }
const PROFILE = { x: WIN.x + 78, y: WIN.y + 40 }

export function Today({ start }: { start: number }): ReactNode {
  const frame = useCurrentFrame()
  const t = start + frame / FPS
  const { p } = pulseAt(t, 7)
  // camera: tight on the profile → full window → pull back for the caption
  const out = ease(ramp(frame, lb(1), lb(4)))
  const back = springAt(frame, lb(9), { damping: 16, stiffness: 120 })
  const s0 = 3.4
  const s = s0 + (1 - s0) * out - back * 0.2
  const camX = -(PROFILE.x - 960) * s0 * (1 - out)
  const camY = -(PROFILE.y - 540) * s0 * (1 - out) + back * 70
  const gpa = useCount(0, 4.22, lb(5), lb(7), 2)
  const open = useCount(0, 16, lb(5.5), lb(7.5))
  const dotLand = springAt(frame, 0, { damping: 9, stiffness: 260 })
  const hl = frame < lb(4) ? 1 : Math.max(0, 1 - (frame - lb(4)) / 30)

  return (
    <Paper t={t}>
      <Cam s={s * (frame > lb(4) ? punch(t, 0.006) : 1)} x={camX} y={camY}>
        <div style={{ position: 'absolute', left: WIN.x, top: WIN.y }}>
          <Window w={WIN.w} h={WIN.h} sidebar={<Sidebar k={1} active={0} highlightProfile={hl} />}>
            <div style={{ position: 'absolute', inset: 0, padding: '64px 70px', fontFamily: FONT.sans }}>
              <div style={{ fontFamily: FONT.serif, fontSize: 52, fontWeight: 500, color: C.ink, height: 70 }}>
                {frame >= lb(3) && <Pop text={T.greeting} at={lb(3)} size={52} weight={500} font={FONT.serif} stagger={3} />}
              </div>
              <div style={{ marginTop: 6, fontSize: 19, color: C.ink3 }}>11月29日星期日 · 2026–2027 Q2</div>
              <div style={{ marginTop: 34, display: 'flex', borderTop: `1px solid ${C.line}`, borderBottom: `1px solid ${C.line}`, padding: '24px 0', marginLeft: -26 }}>
                {[0, 1, 2, 3].map((i) => {
                  const at = lb(5 + i * 0.5)
                  const sp = springAt(frame, at, { damping: 10, stiffness: 220 })
                  const vals = [gpa, open, '1', '08:00']
                  return (
                    <div key={i} style={{ flex: 1, transform: `translateY(${(1 - sp) * 30}px) scale(${(0.8 + 0.2 * sp) * (1 + 0.03 * p)})`, opacity: frame < at ? 0.25 : 1 }}>
                      <Stat label={UI.stats[i]} value={vals[i]} sub={UI.statSubs[i]} tone={i === 2 ? 'bad' : undefined} k={1} />
                    </div>
                  )
                })}
              </div>
              <div style={{ marginTop: 34, borderLeft: `3px solid ${C.accent}b0`, paddingLeft: 24 }}>
                <div style={{ fontSize: 16, color: C.ink3, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ color: C.accent }}>✦</span> {UI.brief}
                </div>
                <div style={{ marginTop: 8, fontSize: 24, fontWeight: 600, color: C.ink, height: 34 }}>{frame >= lb(8) && <Pop text={UI.briefHead} at={lb(8)} size={24} weight={600} stagger={1} lift={14} spin={0} />}</div>
                <div style={{ marginTop: 10 }}>
                  <In at={lb(9)} y={16}>
                    <BriefItem icon={AlertTriangle} tone="bad" course="AP Calculus BC" color={C.course[0]} text="Chapter 6 Homework（已逾期，尽快补交）" tag="已逾期 2 天" tagTone="bad" />
                  </In>
                  <In at={lb(9.5)} y={16}>
                    <BriefItem icon={Clock} tone="warn" course="AP Computer Science A" color={C.course[1]} text="HorseBarn FRQ" tag="明天 22:00" tagTone="warn" />
                  </In>
                  <In at={lb(10)} y={16}>
                    <BriefItem icon={CalendarCheck} tone="neutral" course="Chinese Literature" color={C.course[2]} text="今晚先背一段《赤壁赋》" tag="周二 08:00" tagTone="neutral" />
                  </In>
                </div>
              </div>
              <div style={{ marginTop: 34, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 48 }}>
                <In at={lb(11)} y={24}>
                  <div style={{ fontSize: 18, fontWeight: 600, color: C.ink, marginBottom: 10 }}>
                    明天的课 <span style={{ color: C.ink3, fontWeight: 400 }}>7</span>
                  </div>
                  {[
                    ['08:00 – 08:45', 'Chinese Language and Literature', 'P1 · Ms. Tang', C.course[2]],
                    ['08:55 – 09:40', 'AP English Language', 'P2 · Ms. Reyes', C.course[1]],
                    ['09:50 – 10:35', 'AP Microeconomics', 'P3 · Mr. Feng', C.course[4]]
                  ].map(([time, name, meta, col]) => (
                    <div key={time} style={{ display: 'flex', alignItems: 'center', gap: 18, height: 50 }}>
                      <span style={{ width: 130, fontSize: 16, color: C.ink2, fontVariantNumeric: 'tabular-nums' }}>{time}</span>
                      <span style={{ width: 3, height: 34, borderRadius: 2, background: col }} />
                      <div>
                        <div style={{ fontSize: 17, fontWeight: 500, color: C.ink }}>{name}</div>
                        <div style={{ fontSize: 13, color: C.ink3 }}>{meta}</div>
                      </div>
                    </div>
                  ))}
                </In>
                <In at={lb(11.5)} y={24}>
                  <div style={{ fontSize: 18, fontWeight: 600, color: C.ink, marginBottom: 10 }}>
                    待办 <span style={{ color: C.ink3, fontWeight: 400 }}>16</span>
                  </div>
                  {[
                    ['Chapter 6 Homework', 'AP Calculus BC', '已逾期 2 天', C.bad],
                    ['HorseBarn FRQ', 'AP Computer Science A', '明天 22:00', C.warn],
                    ['《赤壁赋》背诵', 'Chinese Literature', '周二 08:00', C.ink2]
                  ].map(([title, course, due, col]) => (
                    <div key={title} style={{ display: 'flex', alignItems: 'center', gap: 14, height: 50 }}>
                      <span style={{ width: 18, height: 18, borderRadius: 18, border: `2px solid ${C.lineStrong}` }} />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 17, fontWeight: 500, color: C.ink }}>{title}</div>
                        <div style={{ fontSize: 13, color: C.ink3 }}>{course}</div>
                      </div>
                      <span style={{ fontSize: 14, fontWeight: 500, color: col, background: `${col}18`, padding: '3px 9px', borderRadius: 6 }}>{due}</span>
                    </div>
                  ))}
                </In>
              </div>
            </div>
          </Window>
          {/* the dot lands on the profile */}
          {frame < lb(4.5) && (
            <div
              style={{
                position: 'absolute',
                left: 30,
                top: 22 - (1 - dotLand) * 40,
                width: 16,
                height: 16,
                borderRadius: 16,
                background: C.accent,
                opacity: frame < lb(3.5) ? 1 : 1 - (frame - lb(3.5)) / lb(1),
                transform: `scale(${1 + 0.4 * (1 - dotLand)}, ${1 - 0.3 * (1 - dotLand)})`
              }}
            />
          )}
        </div>
      </Cam>
      <Headline text={T.knows} at={lb(10)} y={22} size={70} serif accent="你的课" />
    </Paper>
  )
}
