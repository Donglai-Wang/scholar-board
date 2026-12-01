// 8 · Scholar AI: one sentence → it checks the schedule, tasks, weak spots and notes → a proposal →
// you click confirm → the study blocks drop into the week.
import type { ReactNode } from 'react'
import { CalendarDays, Check, ClipboardList, Crosshair, MousePointer2, NotebookPen, Sparkles } from 'lucide-react'
import { useCurrentFrame } from 'remotion'
import { BEAT, ease, FPS, lb, pulseAt, ramp, springAt } from '../beat'
import { T, UI } from '../content'
import { Cam, Dot, In, Paper, Pop, punch, Type, type DotKey } from '../kit/motion'
import { Headline } from '../kit/text'
import { CourseDot, Tag } from '../kit/ui'
import { C, FONT, SHADOW } from '../theme'

const PANEL = { x: 560, y: 196, w: 800, h: 850 }
const BTN = { x: 46 + 22 + 110, y: 300 + 40 + 14 + 50 + 2 * 82 + 36 }
const LOOK_ICONS = [CalendarDays, ClipboardList, Crosshair, NotebookPen]

export function Agent({ start }: { start: number }): ReactNode {
  const frame = useCurrentFrame()
  const t = start + frame / FPS
  const { p } = pulseAt(t, 7)
  const sendAt = lb(7)
  const sent = springAt(frame, sendAt, { damping: 14, stiffness: 150 })
  const lookAt = [lb(9), lb(10), lb(11), lb(12)]
  const cardAt = lb(14)
  const clickAt = lb(20)
  const zoom = springAt(frame, lb(21), { damping: 16, stiffness: 110 })
  const panelX = PANEL.x + zoom * 420
  const panelS = 1 - zoom * 0.18
  const lookX = (i: number): number => PANEL.x + 46 + 96 + i * 136 + 50
  const lookY = PANEL.y + 250
  const keys: DotKey[] = [
    { at: sendAt, x: PANEL.x + 66, y: PANEL.y + 46, r: 14, mode: 'hide' },
    { at: sendAt + 2, x: PANEL.x + 66, y: PANEL.y + 46, r: 14 },
    { at: lb(8), x: PANEL.x + 120, y: lookY - 4, r: 14, mode: 'think' },
    ...lookAt.map((a, i) => ({ at: a, x: lookX(i), y: lookY - 46, r: 13, arc: 0.6 })),
    { at: lb(13), x: lookX(3), y: lookY - 46, r: 13, mode: 'think' as const },
    { at: cardAt, x: PANEL.x + 64, y: PANEL.y + 420, r: 12, mode: 'hide' as const }
  ]
  const blocks = [
    { title: UI.block1, meta: UI.blockMeta1, day: 1, at: lb(22) },
    { title: UI.block2, meta: UI.blockMeta2, day: 2, at: lb(23) }
  ]
  const cursorP = ease(ramp(frame, lb(17.5), clickAt))
  const pressed = frame >= clickAt && frame < clickAt + 8

  return (
    <Paper t={t}>
      <Cam s={punch(t, 0.008)}>
        <Headline text={T.agentLine1} at={0} out={lb(8)} y={86} size={68} />
        <Headline text={T.agentLine2} at={lb(8)} out={lb(17)} y={86} size={68} accent="课表和薄弱点" />
        <Headline text={T.confirmLine} at={lb(17)} y={86} size={68} accent="你点确认" />

        {/* week view arrives on the left */}
        {frame >= lb(21) && (
          <div style={{ position: 'absolute', left: 110 - (1 - zoom) * 600, top: 250, width: 980, height: 700, borderRadius: 22, background: C.raised, border: `1px solid ${C.line}`, boxShadow: SHADOW, padding: 30, fontFamily: FONT.sans, opacity: Math.min(1, zoom * 2) }}>
            <div style={{ display: 'grid', gridTemplateColumns: '80px repeat(5, 1fr)', gap: 10, fontSize: 22, color: C.ink2 }}>
              <span />
              {UI.week.map((d) => (
                <span key={d} style={{ textAlign: 'center', fontWeight: 600, color: C.ink }}>
                  {d}
                </span>
              ))}
            </div>
            <div style={{ position: 'relative', marginTop: 16, height: 590 }}>
              {['14:15', '15:20', '16:15', '18:30', '19:25', '20:20'].map((h, i) => (
                <div key={h} style={{ position: 'absolute', left: 0, right: 0, top: i * 98, height: 1, background: C.line }}>
                  <span style={{ position: 'absolute', left: 0, top: 6, fontSize: 18, color: C.ink3 }}>{h}</span>
                </div>
              ))}
              {[0, 1, 2, 3, 4].map((d) =>
                [0, 1, 2].map((r) => (
                  <div key={`${d}-${r}`} style={{ position: 'absolute', left: 90 + d * 174, top: r * 98 + 8, width: 164, height: 82, borderRadius: 10, background: `${C.course[(d + r * 2) % 8]}22`, borderLeft: `4px solid ${C.course[(d + r * 2) % 8]}` }} />
                ))
              )}
              {blocks.map((b) => {
                const s = springAt(frame, b.at, { damping: 9, stiffness: 160 })
                if (frame < b.at) return null
                return (
                  <div key={b.title} style={{ position: 'absolute', left: 90 + b.day * 174, top: 3 * 98 + 8 - (1 - s) * 260, width: 164, height: 180, borderRadius: 12, background: `${C.accent}1c`, border: `2px solid ${C.accent}`, padding: 12, fontSize: 18, color: C.ink, transform: `scale(${0.6 + 0.4 * s})` }}>
                    <div style={{ fontWeight: 700, color: C.accent }}>复习 {b.day === 1 ? '①' : '②'}</div>
                    <div style={{ marginTop: 6, lineHeight: 1.35 }}>{b.day === 1 ? 'Shutdown rule' : '长期均衡 + MCQ'}</div>
                    <div style={{ marginTop: 8, color: C.ink2 }}>18:30–19:30</div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Scholar AI panel */}
        <div style={{ position: 'absolute', left: panelX, top: PANEL.y, width: PANEL.w, height: PANEL.h, transform: `scale(${panelS})`, transformOrigin: 'left top', borderRadius: 26, background: C.raised, border: `1px solid ${C.line}`, boxShadow: SHADOW, fontFamily: FONT.sans, overflow: 'hidden' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, height: 92, padding: '0 40px', borderBottom: `1px solid ${C.line}`, fontSize: 28, fontWeight: 600, color: C.ink }}>
            <Sparkles size={28} color={C.accent} /> {UI.aiTitle}
          </div>
          {/* user message */}
          {frame >= sendAt && (
            <div style={{ position: 'absolute', right: 40, top: 120, maxWidth: 680, padding: '18px 24px', borderRadius: 20, background: C.hover, fontSize: 26, lineHeight: 1.45, color: C.ink, transform: `translateY(${(1 - sent) * 420}px) scale(${0.8 + 0.2 * sent})`, transformOrigin: 'right bottom' }}>{T.agentAsk}</div>
          )}
          {/* looked at */}
          {frame >= lb(8.5) && (
            <div style={{ position: 'absolute', left: 46, top: lookY - PANEL.y - 22, display: 'flex', alignItems: 'center', gap: 16 }}>
              <span style={{ fontSize: 22, color: C.ink3, width: 80 }}>{UI.looked}</span>
              {T.agentLooked.map((l, i) => (
                <In key={l} at={lookAt[i]} from={0.3} y={20}>
                  <span style={{ display: 'inline-block', width: 120 }}>
                    <Tag tone="neutral" k={1.35} icon={LOOK_ICONS[i]}>
                      {l}
                    </Tag>
                  </span>
                </In>
              ))}
            </div>
          )}
          {/* reply + proposal */}
          {frame >= lb(13) && (
            <div style={{ position: 'absolute', left: 46, top: 300, right: 46 }}>
              <div style={{ fontSize: 25, color: C.ink, height: 40 }}>
                <Pop text="已安排两个复习时段，等你确认：" at={lb(13)} size={25} weight={500} stagger={1} lift={12} spin={0} />
              </div>
              <In at={cardAt} y={40} from={0.7}>
                <div style={{ marginTop: 14, borderRadius: 18, border: `1px solid ${C.line}`, borderLeft: `4px solid ${C.accent}`, background: C.bg, overflow: 'hidden' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, height: 50, padding: '0 22px', borderBottom: `1px solid ${C.line}`, fontSize: 21, color: C.ink2 }}>
                    <Sparkles size={20} color={C.accent} /> {UI.propose}
                  </div>
                  {[UI.block1, UI.block2].map((b, i) => (
                    <div key={b} style={{ display: 'flex', alignItems: 'flex-start', gap: 14, height: 82, boxSizing: 'border-box', padding: '12px 22px', opacity: frame >= lb(22 + i) ? 0.35 : 1 }}>
                      <span style={{ marginTop: 10 }}>
                        <CourseDot color={C.course[4]} size={12} />
                      </span>
                      <div>
                        <div style={{ fontSize: 24, fontWeight: 500, color: C.ink }}>{b}</div>
                        <div style={{ marginTop: 4, fontSize: 19, color: C.ink2 }}>{i === 0 ? UI.blockMeta1 : UI.blockMeta2}</div>
                      </div>
                    </div>
                  ))}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '10px 22px 14px', borderTop: `1px solid ${C.line}` }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, height: 52, padding: '0 22px', borderRadius: 12, background: frame >= clickAt ? C.ok : C.accent, color: '#fff', fontSize: 23, fontWeight: 600, transform: `scale(${pressed ? 0.92 : 1 + (frame < clickAt && frame > lb(17) ? 0.04 * p : 0)})` }}>
                      <Check size={22} /> {frame >= clickAt ? '已加入日程' : UI.addToPlanner}
                    </span>
                    <span style={{ fontSize: 23, color: C.ink2 }}>{UI.no}</span>
                  </div>
                </div>
              </In>
            </div>
          )}
          {/* input */}
          <div style={{ position: 'absolute', left: 30, right: 30, bottom: 30, height: 84, borderRadius: 18, border: `1.5px solid ${frame < sendAt ? C.accent : C.line}`, display: 'flex', alignItems: 'center', padding: '0 26px', background: C.bg }}>
            {frame < sendAt ? <Type text={T.agentAsk} at={lb(1)} cps={T.agentAsk.length / (5 * BEAT)} size={26} weight={500} /> : <span style={{ fontSize: 25, color: C.ink3 }}>问点什么… Enter 发送</span>}
          </div>
          {/* click ripple */}
          {frame >= clickAt && frame < clickAt + 30 && (
            <div style={{ position: 'absolute', left: BTN.x, top: BTN.y, width: (frame - clickAt) * 9, height: (frame - clickAt) * 9, transform: 'translate(-50%, -50%)', borderRadius: '50%', border: `4px solid ${C.ok}`, opacity: 1 - (frame - clickAt) / 30 }} />
          )}
        </div>
        {/* cursor */}
        {frame >= lb(17.5) && frame < lb(21.5) && (
          <div style={{ position: 'absolute', left: PANEL.x + BTN.x - 8 + (1 - cursorP) * 420, top: PANEL.y + BTN.y - 6 + (1 - cursorP) * 200, transform: `scale(${pressed ? 0.85 : 1})` }}>
            <MousePointer2 size={50} fill={C.ink} color="#fff" strokeWidth={1.5} />
          </div>
        )}
        <Dot keys={keys} t={t} />
      </Cam>
    </Paper>
  )
}
