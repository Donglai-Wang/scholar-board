// 9 · Admissions: band tags spin and lock (reach / target / likely), then the roadmap runs from today to 2028.
import type { ReactNode } from 'react'
import { Flag } from 'lucide-react'
import { useCurrentFrame } from 'remotion'
import { ease, FPS, lb, pulseAt, ramp, springAt } from '../beat'
import { T, UI } from '../content'
import { Cam, In, Paper, punch } from '../kit/motion'
import { Headline } from '../kit/text'
import { Tag, type Tone } from '../kit/ui'
import { C, FONT, SHADOW } from '../theme'

const BAND: { label: string; tone: Tone }[] = [
  { label: '冲刺', tone: 'bad' },
  { label: '匹配', tone: 'warn' },
  { label: '稳妥', tone: 'ok' }
]
const SCHOOLS: { name: string; loc: string; band: number }[] = [
  { name: 'Carnegie Mellon University', loc: 'Pittsburgh, PA', band: 0 },
  { name: 'UC Berkeley', loc: 'Berkeley, CA', band: 0 },
  { name: 'University of Michigan', loc: 'Ann Arbor, MI', band: 1 },
  { name: 'UC San Diego', loc: 'La Jolla, CA', band: 1 },
  { name: 'Purdue University', loc: 'West Lafayette, IN', band: 2 },
  { name: 'Ohio State University', loc: 'Columbus, OH', band: 2 }
]
const MILESTONES = [
  { when: '2027.01', label: '托福冲刺 110', kind: '标化' },
  { when: '2027.05', label: 'AP 考试 ×4', kind: '考试' },
  { when: '2027.07', label: '暑期科研项目', kind: '活动' },
  { when: '2027.10', label: 'SAT 首考', kind: '标化' },
  { when: '2028.08', label: '文书初稿', kind: '文书' },
  { when: '2028.11.01', label: 'CMU · ED 截止', kind: '申请' }
]

export function Admissions({ start }: { start: number }): ReactNode {
  const frame = useCurrentFrame()
  const t = start + frame / FPS
  const { p } = pulseAt(t, 7)
  const listOut = springAt(frame, lb(8), { damping: 16, stiffness: 140 })
  const road = springAt(frame, lb(8), { damping: 16, stiffness: 130 })
  const pan = ease(ramp(frame, lb(9), lb(15)))
  const GAP = 420
  const locked = SCHOOLS.map((_, i) => frame >= lb(2 + i * 0.8))
  const counts = [0, 1, 2].map((b) => SCHOOLS.filter((s, i) => s.band === b && locked[i]).length)

  return (
    <Paper t={t}>
      <Cam s={punch(t, 0.008)}>
        <Headline text={T.admLine1} at={0} out={lb(8)} y={86} size={70} accent="今晚的作业" />
        <Headline text={T.admLine2} at={lb(8)} y={86} size={70} accent="大学" />

        {frame < lb(9.5) && (
          <div style={{ opacity: 1 - listOut, transform: `translateY(${-listOut * 120}px)` }}>
            <In at={0} y={60}>
              <div style={{ position: 'absolute', left: 230, top: 250, width: 1000, borderRadius: 24, background: C.raised, border: `1px solid ${C.line}`, boxShadow: SHADOW, padding: '22px 40px', fontFamily: FONT.sans }}>
                {SCHOOLS.map((s, i) => {
                  const lockAt = lb(2 + i * 0.8)
                  const spinning = frame >= lb(0.5) && frame < lockAt
                  const shown = spinning ? Math.floor(frame / 4 + i) % 3 : s.band
                  const sp = springAt(frame, lockAt, { damping: 8, stiffness: 260 })
                  return (
                    <div key={s.name} style={{ display: 'flex', alignItems: 'center', height: 104, borderBottom: i < SCHOOLS.length - 1 ? `1px solid ${C.line}` : 'none' }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 30, fontWeight: 500, color: C.ink }}>{s.name}</div>
                        <div style={{ marginTop: 4, fontSize: 21, color: C.ink3 }}>{s.loc}</div>
                      </div>
                      <span style={{ display: 'inline-block', transform: `scale(${locked[i] ? 0.8 + 0.2 * sp : 0.9}) translateY(${spinning ? (frame % 4) * 3 - 4 : 0}px)`, opacity: frame < lb(0.5) ? 0 : 1, filter: spinning ? 'blur(1.2px)' : undefined }}>
                        <Tag tone={BAND[shown].tone} k={1.6}>
                          {BAND[shown].label}
                        </Tag>
                      </span>
                    </div>
                  )
                })}
              </div>
            </In>
            {/* balance bar */}
            <In at={lb(1)} y={40}>
              <div style={{ position: 'absolute', left: 1320, top: 330, width: 400, fontFamily: FONT.sans }}>
                <div style={{ fontSize: 24, color: C.ink3 }}>选校结构</div>
                <div style={{ marginTop: 16, display: 'flex', height: 26, borderRadius: 13, overflow: 'hidden', background: C.hover }}>
                  {counts.map((n, b) => (
                    <div key={b} style={{ width: `${(n / 6) * 100}%`, background: [C.bad, C.warn, C.ok][b], opacity: 0.8 }} />
                  ))}
                </div>
                <div style={{ marginTop: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {BAND.map((b, k) => (
                    <div key={b.label} style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 26, color: C.ink }}>
                      <Tag tone={b.tone} k={1.3}>
                        {b.label}
                      </Tag>
                      <span style={{ fontWeight: 700, fontSize: 34, transform: `scale(${1 + 0.08 * p})`, display: 'inline-block' }}>{counts[k]}</span>
                      <span style={{ color: C.ink3 }}>所</span>
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: 26, fontSize: 20, color: C.ink3, lineHeight: 1.5 }}>按透明规则分档，不给录取概率</div>
              </div>
            </In>
          </div>
        )}

        {/* roadmap */}
        {frame >= lb(8) && (
          <div style={{ position: 'absolute', left: 0, top: 520, width: 1920, opacity: Math.min(1, road * 2) }}>
            <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 4, background: C.lineStrong }} />
            <div style={{ position: 'absolute', left: 0, top: 0, transform: `translateX(${780 - pan * (GAP * (MILESTONES.length - 1) - 180) - (1 - road) * 300}px)` }}>
              {/* today marker */}
              <div style={{ position: 'absolute', left: -GAP + 60, top: -44, fontFamily: FONT.sans }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', height: 40, padding: '0 16px', borderRadius: 20, background: C.accent, color: '#fff', fontSize: 22, fontWeight: 600 }}>{UI.todayMark} · 2026.11</span>
              </div>
              {MILESTONES.map((m, i) => {
                const cx = i * GAP
                const screenX = 780 - pan * (GAP * (MILESTONES.length - 1) - 180) + cx
                const near = Math.max(0, 1 - Math.abs(screenX - 960) / 500)
                const last = i === MILESTONES.length - 1
                return (
                  <div key={m.label} style={{ position: 'absolute', left: cx, top: 0, fontFamily: FONT.sans }}>
                    <div style={{ position: 'absolute', left: -15, top: -13, width: 30, height: 30, borderRadius: 30, background: last ? C.accent : C.raised, border: `4px solid ${last ? C.accent : C.ink}`, transform: `scale(${1 + near * 0.5 + near * 0.15 * p})` }} />
                    <div style={{ position: 'absolute', left: -150, width: 300, top: i % 2 ? 50 : -170, textAlign: 'center', transform: `scale(${0.85 + near * 0.3})`, opacity: 0.45 + near * 0.55 }}>
                      <div style={{ fontSize: 22, color: C.ink3 }}>{m.when}</div>
                      <div style={{ marginTop: 8, fontSize: 34, fontWeight: 700, color: last ? C.accent : C.ink, whiteSpace: 'nowrap' }}>
                        {last && <Flag size={30} style={{ marginRight: 8, verticalAlign: '-4px' }} />}
                        {m.label}
                      </div>
                      <div style={{ marginTop: 10 }}>
                        <Tag tone={last ? 'accent' : 'neutral'} k={1.2}>
                          {last ? '还有 703 天' : m.kind}
                        </Tag>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </Cam>
    </Paper>
  )
}
