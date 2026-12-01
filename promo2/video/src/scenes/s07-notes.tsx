// 7 · Photo of handwritten notes → typed note with the graph kept → mind map → a quiz, answered wrong → the cause.
import type { ReactNode } from 'react'
import { Check, MousePointer2, X } from 'lucide-react'
import { interpolate, useCurrentFrame } from 'remotion'
import { ease, FPS, lb, pulseAt, ramp, springAt } from '../beat'
import { T, UI } from '../content'
import { Cam, In, Paper, Pop, punch } from '../kit/motion'
import { Headline } from '../kit/text'
import { Tag } from '../kit/ui'
import { C, FONT, SHADOW } from '../theme'

/** The hand-drawn Micro graph: axes, P = MR line, MC and ATC curves. `draw` 0→1 traces it. */
function MicroGraph({ w = 420, draw = 1, color = C.ink }: { w?: number; draw?: number; color?: string }): ReactNode {
  const h = w * 0.72
  const len = 900
  const dash = (k: number): { strokeDasharray: number; strokeDashoffset: number } => ({ strokeDasharray: len, strokeDashoffset: len * (1 - Math.min(1, Math.max(0, draw * 1.6 - k * 0.2))) })
  return (
    <svg width={w} height={h} viewBox="0 0 420 302" style={{ overflow: 'visible' }}>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M30 8 L32 280 L410 278" stroke={color} strokeWidth={4} {...dash(0)} />
        <path d="M34 150 C140 148 260 152 396 149" stroke={C.accent} strokeWidth={4} {...dash(1)} />
        <path d="M70 250 C150 262 230 230 320 40" stroke="#4D6A94" strokeWidth={4} {...dash(2)} />
        <path d="M60 80 C130 240 260 250 370 70" stroke="#4F7F5A" strokeWidth={4} {...dash(3)} />
      </g>
      <g fontFamily="Caveat" fontSize={30} fill={color} opacity={Math.min(1, draw * 1.5)}>
        <text x={4} y={24}>P</text>
        <text x={398} y={300}>Q</text>
        <text x={330} y={140}>P = MR</text>
        <text x={318} y={36}>MC</text>
        <text x={372} y={70}>ATC</text>
      </g>
    </svg>
  )
}

const PAGE = { x: 170, y: 210, w: 640, h: 780 }
const DOC = { x: 1000, y: 210, w: 760, h: 780 }

export function Notes({ start }: { start: number }): ReactNode {
  const frame = useCurrentFrame()
  const t = start + frame / FPS
  const { p } = pulseAt(t, 7)
  const page = springAt(frame, 0, { damping: 13, stiffness: 120 })
  const flash = frame >= lb(2) ? interpolate(frame, [lb(2), lb(2) + 10], [0.9, 0], { extrapolateRight: 'clamp' }) : 0
  const scan = ease(ramp(frame, lb(3), lb(6)))
  const lift = springAt(frame, lb(6), { damping: 14, stiffness: 120 })
  const phase2 = springAt(frame, lb(8), { damping: 16, stiffness: 120 }) // photo out, doc left, mind map in
  const phase3 = springAt(frame, lb(14), { damping: 16, stiffness: 130 }) // quiz in
  const docX = DOC.x + (PAGE.x - DOC.x) * phase2
  const brackets = frame >= lb(1) && frame < lb(3)
  const clickAt = lb(17)
  const wrong = frame >= clickAt
  const right = frame >= lb(18)

  return (
    <Paper t={t}>
      <Cam s={punch(t, 0.008)}>
        <Headline text={T.notesLine1} at={0} out={lb(8)} y={74} size={66} />
        <Headline text={T.notesLine2} at={lb(8)} out={lb(15)} y={74} size={66} accent="笔记、导图和练习题" />
        <Headline text={T.wrongLine} at={lb(15)} y={74} size={66} accent="错在哪" />

        <div style={{ opacity: 1 - phase3, transform: `translateY(${-phase3 * 160}px)` }}>
          {/* the photographed page */}
          <div style={{ position: 'absolute', left: PAGE.x, top: PAGE.y, width: PAGE.w, height: PAGE.h, transform: `translateX(${(1 - page) * -700 - phase2 * 900}px) rotate(${-4 + (1 - page) * -10}deg)`, borderRadius: 10, background: '#FFFDF6', boxShadow: SHADOW, overflow: 'hidden', backgroundImage: 'repeating-linear-gradient(transparent 0 57px, #DCE5F0 57px 59px)', backgroundPositionY: 20 }}>
            <div style={{ position: 'absolute', left: 50, top: 34, fontFamily: FONT.hand, fontSize: 50, fontWeight: 700, color: '#25356b' }}>AP Micro · Unit 4</div>
            {UI.noteLines.map((l, i) => (
              <div key={i} style={{ position: 'absolute', left: 54, top: 120 + i * 58, fontFamily: FONT.hand, fontSize: 36, color: '#25356b' }}>
                {i + 1}. {l}
              </div>
            ))}
            <div style={{ position: 'absolute', left: 340, top: 352, fontFamily: FONT.handCn, fontSize: 30, color: C.bad, transform: 'rotate(-6deg)' }}>← 停产点！</div>
            <div style={{ position: 'absolute', left: 70, top: 420, opacity: 1 - lift * 0.8 }}>
              <MicroGraph w={460} color="#25356b" />
            </div>
            {/* scan line */}
            {frame >= lb(3) && frame < lb(6.5) && <div style={{ position: 'absolute', left: 0, right: 0, top: scan * PAGE.h - 40, height: 80, background: `linear-gradient(transparent, ${C.accent}33, transparent)` }} />}
          </div>
          {/* viewfinder brackets */}
          {brackets &&
            [
              [PAGE.x - 30, PAGE.y - 30, 0],
              [PAGE.x + PAGE.w - 30, PAGE.y - 30, 90],
              [PAGE.x + PAGE.w - 30, PAGE.y + PAGE.h - 30, 180],
              [PAGE.x - 30, PAGE.y + PAGE.h - 30, 270]
            ].map(([x, y, r], i) => (
              <div key={i} style={{ position: 'absolute', left: x, top: y, width: 60, height: 60, borderTop: `6px solid ${C.ink}`, borderLeft: `6px solid ${C.ink}`, transform: `rotate(${r}deg) scale(${1 + 0.15 * p})` }} />
            ))}

          {/* the typed note */}
          {frame >= lb(3) && (
            <div style={{ position: 'absolute', left: docX, top: DOC.y, width: DOC.w, height: DOC.h, borderRadius: 22, background: C.raised, border: `1px solid ${C.line}`, boxShadow: SHADOW, padding: '40px 46px', fontFamily: FONT.sans, transform: `scale(${1 - 0.12 * phase2})`, transformOrigin: 'left center' }}>
              <div style={{ fontSize: 34, fontWeight: 700, color: C.ink, height: 44 }}>
                <Pop text={UI.noteTitle} at={lb(3)} size={34} weight={700} stagger={1} lift={14} spin={0} />
              </div>
              <div style={{ marginTop: 6, fontSize: 19, color: C.ink3 }}>拍照导入 · 刚刚</div>
              <div style={{ marginTop: 22 }}>
                {UI.noteLines.map((l, i) => (
                  <In key={i} at={lb(3.6 + i * 0.6)} y={14}>
                    <div style={{ fontSize: 27, lineHeight: '48px', color: C.ink }}>
                      {i + 1}. {l}
                    </div>
                  </In>
                ))}
              </div>
              {frame >= lb(6) && (
                <div style={{ position: 'absolute', left: 60 + (1 - lift) * -760, top: 400 + (1 - lift) * 20, transform: `rotate(${(1 - lift) * -4}deg) scale(${0.9 + 0.1 * lift})`, background: '#FFFDF6', borderRadius: 12, padding: 14, boxShadow: lift < 1 ? SHADOW : 'none', border: `1px solid ${C.line}` }}>
                  <MicroGraph w={420} color="#25356b" />
                </div>
              )}
            </div>
          )}

          {/* mind map */}
          {frame >= lb(8) && (
            <svg style={{ position: 'absolute', left: 860, top: 250, overflow: 'visible' }} width={960} height={700}>
              {UI.mind.slice(1).map((label, i) => {
                const at = lb(9 + i)
                const d = Math.min(1, Math.max(0, (frame - at) / 14))
                const y = 60 + i * 160
                return (
                  <g key={label}>
                    <path d={`M 200 350 C 320 350 320 ${y} 460 ${y}`} fill="none" stroke={C.lineStrong} strokeWidth={4} strokeDasharray={400} strokeDashoffset={400 * (1 - d)} />
                    {frame >= at + 8 && (
                      <foreignObject x={470} y={y - 34} width={460} height={70}>
                        <In at={at + 8} y={0} from={0.4}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', height: 64, padding: '0 26px', borderRadius: 32, background: C.raised, border: `1.5px solid ${C.line}`, fontFamily: FONT.sans, fontSize: 30, color: C.ink, whiteSpace: 'nowrap' }}>{label}</span>
                        </In>
                      </foreignObject>
                    )}
                  </g>
                )
              })}
              <foreignObject x={0} y={310} width={230} height={90}>
                <In at={lb(8.5)} y={0} from={0.3}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', height: 80, padding: '0 30px', borderRadius: 40, background: C.ink, color: '#fff', fontFamily: FONT.sans, fontSize: 34, fontWeight: 700, whiteSpace: 'nowrap', transform: `scale(${1 + 0.05 * p})` }}>{UI.mind[0]}</span>
                </In>
              </foreignObject>
            </svg>
          )}
        </div>

        {/* quiz */}
        {frame >= lb(14) && (
          <div style={{ position: 'absolute', left: 380, top: 300, width: 1160, padding: '44px 54px', borderRadius: 28, background: C.raised, border: `1px solid ${C.line}`, boxShadow: SHADOW, fontFamily: FONT.sans, opacity: Math.min(1, phase3 * 2), transform: `translateY(${(1 - phase3) * 200}px)` }}>
            <div style={{ fontSize: 20, color: C.ink3 }}>AP 风格练习 · 第 1 / 5 题</div>
            <div style={{ marginTop: 14, fontSize: 36, fontWeight: 600, color: C.ink, lineHeight: 1.4 }}>{UI.quizQ}</div>
            <div style={{ marginTop: 28, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18 }}>
              {UI.quizA.map((a, i) => {
                const isWrong = i === 0 && wrong
                const isRight = i === 1 && right
                const sp = isWrong ? springAt(frame, clickAt, { damping: 8, stiffness: 300 }) : isRight ? springAt(frame, lb(18), { damping: 8, stiffness: 300 }) : 1
                return (
                  <div key={a} style={{ display: 'flex', alignItems: 'center', gap: 18, height: 78, padding: '0 26px', borderRadius: 16, border: `2px solid ${isWrong ? C.bad : isRight ? C.ok : C.line}`, background: isWrong ? `${C.bad}12` : isRight ? `${C.ok}14` : C.bg, fontSize: 30, color: C.ink, transform: `scale(${0.96 + 0.04 * sp}) translateX(${isWrong && frame < clickAt + 14 ? Math.sin(frame * 2) * 6 : 0}px)` }}>
                    <span style={{ color: C.ink3, fontWeight: 600 }}>{'ABCD'[i]}</span>
                    <span style={{ flex: 1 }}>{a}</span>
                    {isWrong && <X size={30} color={C.bad} />}
                    {isRight && <Check size={30} color={C.ok} />}
                  </div>
                )
              })}
            </div>
            <div style={{ marginTop: 28, height: 60, display: 'flex', alignItems: 'center', gap: 18 }}>
              <In at={lb(19)} from={0.3} y={10}>
                <span style={{ display: 'inline-block', transform: `rotate(${Math.sin(frame / 5) * 2}deg) scale(${1 + 0.06 * p})` }}>
                  <Tag tone="bad" k={1.7}>
                    {UI.cause}
                  </Tag>
                </span>
              </In>
              <In at={lb(19.5)} y={10}>
                <span style={{ fontSize: 28, color: C.ink2 }}>停产看的是 AVC，不是 ATC。</span>
              </In>
            </div>
            {/* cursor */}
            {frame >= lb(15.5) && frame < lb(18) && (
              <div style={{ position: 'absolute', left: 300 + (1 - ease(ramp(frame, lb(15.5), clickAt))) * 500, top: 270 + (1 - ease(ramp(frame, lb(15.5), clickAt))) * 220, transform: `scale(${frame >= clickAt && frame < clickAt + 6 ? 0.85 : 1})` }}>
                <MousePointer2 size={46} fill={C.ink} color="#fff" strokeWidth={1.5} />
              </div>
            )}
          </div>
        )}
        {/* shutter flash */}
        {flash > 0 && <div style={{ position: 'absolute', inset: 0, background: '#fff', opacity: flash }} />}
      </Cam>
    </Paper>
  )
}
