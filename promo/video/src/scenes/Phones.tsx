import type { ReactNode } from 'react'
import { AbsoluteFill, Img, staticFile } from 'remotion'
import { Phone } from '../components/Phone'
import { T } from '../content'
import { ease, prog } from '../lib/anim'
import { useAbsTime } from '../lib/time'
import { FONT } from '../theme'

/** 0:26 – 0:28  Long-press the teacher's message → 复制 → 已复制. Bright stage, phone as a product shot. */
export function ChatCopy({ start }: { start: number }): ReactNode {
  const t = useAbsTime()
  const enter = prog(t, start, 0.55, ease.out)
  const press = prog(t, start + 0.5, 0.25, ease.out) // long-press begins
  const menu = prog(t, start + 0.75, 0.22, ease.out)
  const tap = prog(t, start + 1.15, 0.12, ease.out)
  const toast = Math.min(prog(t, start + 1.3, 0.18, ease.out), 1 - prog(t, start + 1.85, 0.2, ease.inOut))
  const k = 1.25
  const PX = 960 - (414 * k) / 2 // phone left edge (screen px), centred under the caption
  const PY = 190 + (1 - enter) * 160 // phone top edge (its bottom runs off frame)
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(90% 80% at 50% 45%, #f7f5f0 0%, #ebe8e1 100%)' }}>
      <div style={{ position: 'absolute', left: PX, top: PY, opacity: enter }}>
        <Phone scale={k} dark={false} time="23:51">
          <AbsoluteFill style={{ background: '#ededed', fontFamily: FONT.sans }}>
            {/* header */}
            <div style={{ position: 'absolute', top: 54, left: 0, right: 0, height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#ededed', borderBottom: '1px solid #dcdcdc', fontSize: 17, fontWeight: 600, color: '#111' }}>
              <span style={{ position: 'absolute', left: 16, fontSize: 24, fontWeight: 400 }}>‹</span>
              {T.chatGroup}（48）
              <span style={{ position: 'absolute', right: 18, fontSize: 20, letterSpacing: 1 }}>···</span>
            </div>
            <div style={{ position: 'absolute', top: 112, left: 0, right: 0, padding: '0 12px', display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ textAlign: 'center', fontSize: 13, color: '#9a9a9a' }}>23:40</div>
              <Bubble who="林" side="left" text={T.chatEarlier[1]} />
              <Bubble who="Wu" side="left" text={T.chatEarlier[2]} teacher />
              <Bubble who="我" side="right" text={T.chatEarlier[0]} />
              <div style={{ textAlign: 'center', fontSize: 13, color: '#9a9a9a' }}>23:47</div>
              <div style={{ position: 'relative' }}>
                <Bubble who="Wu" side="left" text={T.chatMsg} teacher pressed={press * (1 - toast * 0)} />
                {/* context menu */}
                {menu > 0 && (
                  <div style={{ position: 'absolute', left: 52, top: -112, width: 290, padding: '12px 10px', borderRadius: 12, background: '#4c4c4c', display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', rowGap: 12, opacity: menu, transform: `scale(${0.9 + 0.1 * menu})`, transformOrigin: '30% 100%', boxShadow: '0 8px 24px rgba(0,0,0,0.25)' }}>
                    {T.chatMenu.slice(0, 5).map((m, i) => (
                      <div key={m} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, color: '#fff', fontSize: 12, opacity: i === 0 ? 1 : 0.92 }}>
                        <div style={{ width: 26, height: 26, borderRadius: 6, background: i === 0 && tap > 0 ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <MenuIcon i={i} />
                        </div>
                        {m}
                      </div>
                    ))}
                    <div style={{ position: 'absolute', left: 36, bottom: -8, width: 16, height: 16, background: '#4c4c4c', transform: 'rotate(45deg)' }} />
                  </div>
                )}
              </div>
            </div>
            {/* input bar */}
            <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 84, background: '#f7f7f7', borderTop: '1px solid #dcdcdc', display: 'flex', gap: 10, alignItems: 'flex-start', padding: '10px 12px' }}>
              <div style={{ width: 30, height: 30, borderRadius: 15, border: '1.6px solid #333' }} />
              <div style={{ flex: 1, height: 38, borderRadius: 6, background: '#fff' }} />
              <div style={{ width: 30, height: 30, borderRadius: 15, border: '1.6px solid #333' }} />
            </div>
            {/* toast */}
            {toast > 0 && (
              <div style={{ position: 'absolute', left: 120, top: 360, width: 150, height: 120, borderRadius: 12, background: 'rgba(40,40,40,0.88)', color: '#fff', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, opacity: toast, fontSize: 16 }}>
                <svg width="34" height="34" viewBox="0 0 24 24">
                  <path d="M5 12.5l4.5 4.5L19 7.5" stroke="#fff" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {T.copied}
              </div>
            )}
          </AbsoluteFill>
        </Phone>
      </div>
      {/* finger tap indicator */}
      {t > start + 0.45 && t < start + 1.35 && (
        <div style={{ position: 'absolute', left: PX + (12 + (tap > 0 ? 92 : 190)) * k, top: PY + (12 + (tap > 0 ? 545 : 690)) * k, width: 46, height: 46, marginLeft: -23, marginTop: -23, borderRadius: 23, background: 'rgba(40,40,40,0.18)', border: '2px solid rgba(255,255,255,0.8)', transform: `scale(${0.9 + 0.1 * press})` }} />
      )}
    </AbsoluteFill>
  )
}

function Bubble({ who, side, text, teacher, pressed = 0 }: { who: string; side: 'left' | 'right'; text: string; teacher?: boolean; pressed?: number }): ReactNode {
  const avatar = (
    <div style={{ width: 38, height: 38, borderRadius: 6, flexShrink: 0, background: teacher ? '#4d6a94' : side === 'right' ? '#b65a38' : '#a9792c', color: '#fff', fontSize: 14, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{who}</div>
  )
  const bg = side === 'right' ? '#95ec69' : '#fff'
  return (
    <div style={{ display: 'flex', flexDirection: side === 'right' ? 'row-reverse' : 'row', gap: 9, alignItems: 'flex-start' }}>
      {avatar}
      <div style={{ maxWidth: 262, padding: '9px 12px', borderRadius: 6, background: pressed > 0 ? `color-mix(in srgb, ${bg} ${100 - pressed * 18}%, #000)` : bg, fontSize: 15.5, lineHeight: 1.45, color: '#111', transform: `scale(${1 - pressed * 0.015})` }}>{text}</div>
    </div>
  )
}

function MenuIcon({ i }: { i: number }): ReactNode {
  const d = [
    'M8 4h9v12H8z M5 7v13h10', // copy
    'M4 12h12 M12 6l6 6-6 6', // forward
    'M12 4l2.5 5 5.5.8-4 3.9 1 5.5-5-2.6-5 2.6 1-5.5-4-3.9 5.5-.8z', // star
    'M5 6h14 M5 12h14 M5 18h14', // multi
    'M6 9h12 M6 13h8' // quote
  ][i]
  return (
    <svg width="16" height="16" viewBox="0 0 24 24">
      <path d={d} stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** 0:39 – 0:40  The phone camera aimed at the notebook; shutter + flash at `shutter`. */
export function CameraShot({ start, shutter }: { start: number; shutter: number }): ReactNode {
  const t = useAbsTime()
  const p = prog(t, start, 1.0, (x) => x)
  const flash = Math.max(0, 1 - Math.abs(t - shutter) / 0.09)
  const press = Math.max(0, 1 - Math.abs(t - (shutter - 0.05)) / 0.12)
  const phoneScale = 1.0
  const W = 414 * phoneScale
  return (
    <AbsoluteFill style={{ background: '#1e1712', overflow: 'hidden' }}>
      {/* the notebook on the desk, out of focus behind the phone */}
      <Img src={staticFile('notebook-photo.png')} style={{ position: 'absolute', left: -60, top: -760, width: 2040, transform: `scale(${1.02 + p * 0.03})`, filter: 'blur(7px) brightness(0.72)' }} />
      <div style={{ position: 'absolute', left: 960 - W / 2, top: 60, transform: `rotate(${-3 + p * 1}deg) translateY(${(1 - prog(t, start, 0.4, ease.out)) * 60}px)` }}>
        <Phone scale={phoneScale} time="23:58">
          <AbsoluteFill style={{ background: '#000' }}>
            {/* viewfinder: same page, sharp */}
            <div style={{ position: 'absolute', left: 0, right: 0, top: 120, height: 520, overflow: 'hidden' }}>
              <Img src={staticFile('notebook-photo.png')} style={{ position: 'absolute', left: -40, top: -120 - p * 6, width: 470 }} />
              {/* focus square */}
              <div style={{ position: 'absolute', left: 150, top: 200, width: 90, height: 90, border: '1.5px solid #ffd60a', opacity: prog(t, start + 0.15, 0.2) * (1 - prog(t, start + 0.7, 0.2)) }} />
            </div>
            <div style={{ position: 'absolute', left: 0, right: 0, bottom: 150, textAlign: 'center', color: '#ffd60a', fontSize: 14, fontWeight: 600, fontFamily: FONT.sans }}>{T.cameraMode}</div>
            {/* shutter */}
            <div style={{ position: 'absolute', left: '50%', bottom: 50, width: 78, height: 78, marginLeft: -39, borderRadius: 39, border: '4px solid #fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ width: 62, height: 62, borderRadius: 31, background: '#fff', transform: `scale(${1 - press * 0.12})` }} />
            </div>
            <div style={{ position: 'absolute', left: 40, bottom: 64, width: 46, height: 46, borderRadius: 8, background: '#333', overflow: 'hidden' }}>
              {t > shutter && <Img src={staticFile('notebook-photo.png')} style={{ width: 46, height: 62 }} />}
            </div>
            <AbsoluteFill style={{ background: '#fff', opacity: flash * 0.9 }} />
          </AbsoluteFill>
        </Phone>
      </div>
      <AbsoluteFill style={{ background: '#fff', opacity: flash * 0.55 }} />
    </AbsoluteFill>
  )
}
