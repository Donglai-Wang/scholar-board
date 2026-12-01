// 5 · A teacher's notice is pasted; the dot hops over the keywords, which fly into two tasks.
import type { ReactNode } from 'react'
import { Wand2 } from 'lucide-react'
import { useCurrentFrame } from 'remotion'
import { FPS, lb, pulseAt, springAt } from '../beat'
import { T } from '../content'
import { Cam, Dot, In, Mark, Paper, punch, type DotKey } from '../kit/motion'
import { estW, Headline } from '../kit/text'
import { TaskRow } from '../kit/ui'
import { C, FONT, SHADOW } from '../theme'

const SIZE = 34
const BUBBLE = { x: 130, y: 400, w: 800 }
// the notice, split so keywords can be highlighted; line breaks fixed for layout
const LINES: { text: string; key?: number }[][] = [
  [{ text: '【AP Physics C】' }, { text: '下周二', key: 0 }, { text: '交' }],
  [{ text: 'Lab Report', key: 1 }, { text: ': Rotational Inertia，' }],
  [{ text: '下周四' }, { text: '第 8 节', key: 2 }, { text: ' Unit 5 ' }, { text: '小测', key: 3 }, { text: '，' }],
  [{ text: '带计算器。' }]
]
const LINE_H = 54
const PAD = { x: 34, y: 96 }

/** Screen position of keyword k (centre), from the fixed layout above. */
function keyPos(k: number): { x: number; y: number; w: number } {
  for (let li = 0; li < LINES.length; li++) {
    let x = 0
    for (const seg of LINES[li]) {
      const w = estW(seg.text, SIZE)
      if (seg.key === k) return { x: BUBBLE.x + PAD.x + x + w / 2, y: BUBBLE.y + PAD.y + li * LINE_H + LINE_H / 2, w }
      x += w
    }
  }
  return { x: 0, y: 0, w: 0 }
}

export function Notice({ start }: { start: number }): ReactNode {
  const frame = useCurrentFrame()
  const t = start + frame / FPS
  const { p } = pulseAt(t, 7)
  const bubble = springAt(frame, 0, { damping: 13, stiffness: 160 })
  const hits = [lb(3), lb(4), lb(5), lb(6)]
  const keys: DotKey[] = [
    { at: 0, x: 960, y: -60, r: 16 },
    { at: lb(2.5), x: keyPos(0).x, y: keyPos(0).y - 42, r: 16, arc: 0.3 },
    ...hits.slice(1).map((h, i) => ({ at: h - 2, x: keyPos(i + 1).x, y: keyPos(i + 1).y - 42, r: 16, arc: 0.45 })),
    { at: lb(7.5), x: 1240, y: 480, r: 16, arc: 0.3 },
    { at: lb(9.5), x: 1240, y: 690, r: 16, arc: 0.2 },
    { at: lb(12), x: 1560, y: 160, r: 12, mode: 'dot' as const, arc: 0.2 }
  ]
  // keyword copies flying to the task rows
  const fly = (k: number, to: { x: number; y: number }, at: number): ReactNode => {
    const s = springAt(frame, at, { damping: 15, stiffness: 120 })
    if (frame < at || s > 0.98) return null
    const from = keyPos(k)
    const label = LINES.flat().find((x) => x.key === k)!.text
    return (
      <div style={{ position: 'absolute', left: from.x + (to.x - from.x) * s, top: from.y + (to.y - from.y) * s - Math.sin(Math.PI * s) * 120, transform: `translate(-50%, -50%) scale(${1 - 0.3 * s})`, fontFamily: FONT.sans, fontSize: SIZE, fontWeight: 600, color: C.accent, opacity: 1 - s * 0.6 }}>{label}</div>
    )
  }

  return (
    <Paper t={t}>
      <Cam s={punch(t, 0.008)}>
        <Headline text={T.noticeLine1} at={0} out={lb(10)} y={110} size={68} />
        <Headline text={T.noticeLine2} at={lb(10)} y={110} size={68} accent="待办" />
        {/* the notice bubble */}
        <div style={{ position: 'absolute', left: BUBBLE.x, top: BUBBLE.y, width: BUBBLE.w, transform: `translateX(${(1 - bubble) * -200}px) rotate(${(1 - bubble) * -6}deg)`, opacity: Math.min(1, bubble * 2) }}>
          <div style={{ background: C.raised, borderRadius: 26, border: `1px solid ${C.line}`, boxShadow: SHADOW, padding: `${PAD.x - 6}px ${PAD.x}px ${PAD.x}px` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontFamily: FONT.sans, fontSize: 22, color: C.ink2, height: 54 }}>
              <span style={{ width: 44, height: 44, borderRadius: 12, background: C.course[5], color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 20 }}>吴</span>
              {T.noticeFrom}
              <span style={{ marginLeft: 'auto', color: C.ink3, fontSize: 18 }}>班级群 · 21:47</span>
            </div>
            <div style={{ marginTop: 14 }}>
              {LINES.map((line, li) => (
                <div key={li} style={{ height: LINE_H, display: 'flex', alignItems: 'center', fontFamily: FONT.sans, fontSize: SIZE, color: C.ink, whiteSpace: 'pre' }}>
                  {line.map((seg, si) =>
                    seg.key !== undefined ? (
                      <Mark key={si} at={hits[seg.key]} dur={8}>
                        <span style={{ fontWeight: frame >= hits[seg.key] ? 700 : 400, color: frame >= hits[seg.key] ? C.accent : C.ink }}>{seg.text}</span>
                      </Mark>
                    ) : (
                      <span key={si}>{seg.text}</span>
                    )
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
        {/* arrow + capture chip */}
        <In at={lb(7)} style={{ position: 'absolute', left: 962, top: 560 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, height: 52, padding: '0 20px', borderRadius: 26, background: C.ink, color: '#fff', fontFamily: FONT.sans, fontSize: 22, fontWeight: 600, transform: `scale(${1 + 0.05 * p})` }}>
            <Wand2 size={22} /> AI 识别
          </div>
        </In>
        {fly(1, { x: 1440, y: 480 }, lb(7.5))}
        {fly(0, { x: 1610, y: 480 }, lb(7.75))}
        {fly(3, { x: 1440, y: 690 }, lb(9))}
        {fly(2, { x: 1610, y: 690 }, lb(9.25))}
        <div style={{ position: 'absolute', left: 1150, top: 430, width: 660, display: 'flex', flexDirection: 'column', gap: 100 }}>
          <In at={lb(8)} y={40}>
            <TaskRow title={T.task1} course="AP Physics C: Mechanics" color={C.course[5]} due={T.due1} tone="warn" k={1.05} done={frame >= lb(17) ? 1 : 0} />
          </In>
          <In at={lb(9.5)} y={40}>
            <TaskRow title={T.task2} course="AP Physics C: Mechanics" color={C.course[5]} due={T.due2} tone="info" k={1.05} />
          </In>
        </div>
        <Dot keys={keys} t={t} />
      </Cam>
    </Paper>
  )
}
