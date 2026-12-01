// 6 · GPA by the school's own rules: 93.4% → 93 (truncated) → A → AP 4.9 → GPA 4.22; then the target calculator.
import type { ReactNode } from 'react'
import { ArrowRight, Check, Crosshair } from 'lucide-react'
import { useCurrentFrame } from 'remotion'
import { FPS, lb, pulseAt, springAt } from '../beat'
import { T } from '../content'
import { Cam, In, Paper, punch, useCount } from '../kit/motion'
import { Headline } from '../kit/text'
import { Tag } from '../kit/ui'
import { C, FONT, SHADOW } from '../theme'

const pos = (v: number): number => ((v - 50) / 50) * 100 // 50–100% scale

function Token({ at, big, label, accent }: { at: number; big: ReactNode; label: string; accent?: boolean }): ReactNode {
  return (
    <In at={at} from={0.4} y={50}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ minWidth: 200, height: 150, padding: '0 34px', borderRadius: 28, background: accent ? C.ink : C.raised, color: accent ? '#fff' : C.ink, border: `1px solid ${C.line}`, boxShadow: SHADOW, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FONT.sans, fontSize: 84, fontWeight: 700, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums' }}>{big}</div>
        <div style={{ marginTop: 18, fontFamily: FONT.sans, fontSize: 24, color: C.ink2 }}>{label}</div>
      </div>
    </In>
  )
}

export function Grades({ start }: { start: number }): ReactNode {
  const frame = useCurrentFrame()
  const t = start + frame / FPS
  const { p } = pulseAt(t, 7)
  const chainOut = springAt(frame, lb(8), { damping: 16, stiffness: 150 })
  const drop = springAt(frame, lb(2.4), { damping: 20, stiffness: 90 })
  const gpa = useCount(0, 4.22, lb(5), lb(6.6), 2)
  const card = springAt(frame, lb(8.5), { damping: 14, stiffness: 150 })
  const bars = [
    { name: 'Major Assessments', w: 30, cur: 89.0, need: 95.2, at: lb(10) },
    { name: 'Minor Assessments', w: 25, cur: 94.0, need: null, at: lb(11) },
    { name: 'Classwork', w: 20, cur: 90.5, need: 93.8, at: lb(12) }
  ]
  const arrow = (at: number): ReactNode => (
    <In at={at} from={0.2} y={0}>
      <ArrowRight size={54} color={C.ink3} style={{ marginTop: 48 }} />
    </In>
  )

  return (
    <Paper t={t}>
      <Cam s={punch(t, 0.008)}>
        <Headline text="按你们学校的规则算 GPA" at={0} out={lb(8)} y={120} size={70} accent="学校的规则" />
        <Headline text={T.targetLine} at={lb(8)} y={120} size={70} accent="还差多少" />
        {frame < lb(9.5) && (
          <div style={{ position: 'absolute', left: 0, right: 0, top: 440, display: 'flex', justifyContent: 'center', alignItems: 'flex-start', gap: 26, opacity: 1 - chainOut, transform: `translateY(${-chainOut * 80}px) scale(${1 - chainOut * 0.1})` }}>
            <Token at={lb(1)} big="93.4%" label="学段成绩" />
            {arrow(lb(1.75))}
            <Token
              at={lb(2)}
              big={
                <span style={{ position: 'relative' }}>
                  93
                  <span style={{ position: 'absolute', left: '100%', color: C.bad, transform: `translate(${drop * 30}px, ${drop * 260}px) rotate(${drop * 70}deg)`, opacity: 1 - drop }}>.4</span>
                </span>
              }
              label="截断取整"
            />
            {arrow(lb(2.75))}
            <Token at={lb(3)} big="A" label="SNA 字母线" />
            {arrow(lb(3.75))}
            <Token at={lb(4)} big={<span style={{ fontSize: 70 }}>AP 4.9</span>} label="AP 绩点" />
            {arrow(lb(4.75))}
            <Token at={lb(5)} big={<span style={{ transform: `scale(${1 + 0.04 * p})`, display: 'inline-block' }}>{gpa}</span>} label="加权 GPA" accent />
          </div>
        )}
        {frame >= lb(8.5) && (
          <div style={{ position: 'absolute', left: 360, top: 330, width: 1200, padding: '44px 56px', borderRadius: 28, background: C.raised, border: `1px solid ${C.line}`, boxShadow: SHADOW, transform: `translateY(${(1 - card) * 120}px) scale(${0.85 + 0.15 * card})`, opacity: Math.min(1, card * 2), fontFamily: FONT.sans }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 30, fontWeight: 600, color: C.ink }}>
              <Crosshair size={30} color={C.ink2} /> 目标计算
              <span style={{ marginLeft: 'auto' }}>
                <Tag tone="accent" k={1.4}>
                  目标 A · ≥ 93%
                </Tag>
              </span>
            </div>
            <div style={{ marginTop: 40, display: 'flex', flexDirection: 'column', gap: 38 }}>
              {bars.map((b) => {
                const s = springAt(frame, b.at, { damping: 11, stiffness: 140 })
                const needX = b.need ? pos(b.cur) + (pos(b.need) - pos(b.cur)) * s : pos(b.cur)
                return (
                  <div key={b.name} style={{ display: 'grid', gridTemplateColumns: '300px 1fr 200px', alignItems: 'center', gap: 30, fontSize: 26 }}>
                    <span style={{ color: C.ink }}>{b.name}</span>
                    <div style={{ position: 'relative', height: 14, borderRadius: 8, background: C.hover }}>
                      <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${pos(b.cur)}%`, background: C.lineStrong, borderRadius: 8 }} />
                      <div style={{ position: 'absolute', left: `${pos(b.cur)}%`, top: -10, width: 4, height: 34, background: C.ink3, borderRadius: 2 }} />
                      {b.need && frame >= b.at && <div style={{ position: 'absolute', left: `${needX}%`, top: -14, width: 8, height: 42, marginLeft: -4, background: C.accent, borderRadius: 4, boxShadow: `0 0 0 ${6 * p}px ${C.accent}22` }} />}
                    </div>
                    <span style={{ textAlign: 'right', fontWeight: 600, color: b.need ? C.accent : C.ok, opacity: frame >= b.at ? 1 : 0 }}>
                      {b.need ? (
                        `≥ ${(b.cur + (b.need - b.cur) * s).toFixed(1)}%`
                      ) : (
                        <Tag tone="ok" k={1.3} icon={Check}>
                          保持即可
                        </Tag>
                      )}
                    </span>
                  </div>
                )
              })}
            </div>
            <div style={{ marginTop: 34, display: 'flex', gap: 30, fontSize: 21, color: C.ink3 }}>
              <span>▍当前平均</span>
              <span style={{ color: C.accent }}>▍需要达到</span>
              <span style={{ marginLeft: 'auto' }}>50% – 100%</span>
            </div>
          </div>
        )}
      </Cam>
    </Paper>
  )
}
