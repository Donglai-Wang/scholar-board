import type { ReactNode } from 'react'
import { AbsoluteFill, Img, Sequence, staticFile } from 'remotion'
import { ChatIcon, Phone } from '../components/Phone'
import { Grain, Stock, Vignette } from '../components/Film'
import { Reveal } from '../components/Text'
import { T } from '../content'
import { ease, keys, prog, useTime } from '../lib/anim'
import { TimeBase, useAbsTime } from '../lib/time'
import { C, FONT } from '../theme'
import { f, S } from '../timeline'

const nightCaption = (text: string, at: number, out: number, top = 800, size = 64): ReactNode => (
  <div style={{ position: 'absolute', left: 0, right: 0, top, textAlign: 'center', fontFamily: FONT.sans, zIndex: 45 }}>
    <Reveal at={at} out={out}>
      <div style={{ fontSize: size, fontWeight: 700, color: C.nightText, letterSpacing: 0.5, textShadow: '0 2px 24px rgba(0,0,0,0.55)' }}>{text}</div>
    </Reveal>
  </div>
)

/** Absolute time inside a Sequence that starts at `start`. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const useAbs = (_start: number): number => useAbsTime()

// ---------- 0:00 – 0:04  moon, "周日 23:47" ----------
function Open(): ReactNode {
  const t = useAbs(S.open[0])
  const fadeIn = prog(t, 0, 1.2, ease.soft)
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ opacity: fadeIn }}>
        <Stock id="4433" from={2} progress={prog(t, 0, 5, (x) => x)} zoom={[1.06, 1.14]} />
      </AbsoluteFill>
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', fontFamily: FONT.sans }}>
        <Reveal at={1.25} out={3.85} dur={1}>
          <div style={{ fontSize: 112, fontWeight: 700, color: C.nightText, letterSpacing: 2, textShadow: '0 4px 40px rgba(0,0,0,0.6)' }}>
            周日 <span style={{ fontFamily: '"Inter"', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>23:47</span>
          </div>
        </Reveal>
      </AbsoluteFill>
    </AbsoluteFill>
  )
}

// ---------- 0:04 – 0:08  lock screen, notifications on the beat ----------
const NOTIF_AT = [4.75, 5.75, 6.75]
function Lock(): ReactNode {
  const t = useAbs(S.lock[0])
  const wake = prog(t, 4.45, 0.35, ease.soft)
  const inP = prog(t, S.lock[0], 0.6, ease.out)
  const push = prog(t, S.lock[0], 4.2, (x) => x)
  return (
    <AbsoluteFill style={{ background: '#050505', overflow: 'hidden' }}>
      {/* bedroom at night, out of focus */}
      <AbsoluteFill style={{ filter: 'blur(26px) brightness(0.42) saturate(0.8)', transform: 'scale(1.15)' }}>
        <Stock id="39789" from={4} zoom={[1, 1]} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: 'radial-gradient(60% 70% at 62% 50%, rgba(255,214,170,0.10) 0%, rgba(0,0,0,0) 60%)' }} />
      <div style={{ position: 'absolute', left: 1035, top: 52, opacity: inP, transform: `perspective(2400px) rotateY(${-10 + push * 4}deg) rotateZ(${-1.5 + push}deg) translateY(${(1 - inP) * 40}px) scale(${1.0 + push * 0.04})`, transformOrigin: '50% 50%' }}>
        <Phone scale={1.12} time="">
          <LockScreen t={t} wake={wake} />
        </Phone>
      </div>
      <div style={{ position: 'absolute', left: 150, top: 400, fontFamily: FONT.sans, zIndex: 45 }}>
        <Reveal at={6.9} out={8.0}>
          <div style={{ fontSize: 68, fontWeight: 700, color: C.nightText, lineHeight: 1.25 }}>群里又来了</div>
          <div style={{ fontSize: 68, fontWeight: 700, color: C.nightText, lineHeight: 1.25 }}>
            <span style={{ fontFamily: '"Inter"', color: C.darkAccent }}>3</span> 条作业通知
          </div>
        </Reveal>
      </div>
    </AbsoluteFill>
  )
}

function LockScreen({ t, wake }: { t: number; wake: number }): ReactNode {
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(170deg, #1d2740 0%, #2a2238 45%, #141018 100%)' }}>
      <AbsoluteFill style={{ background: 'radial-gradient(80% 50% at 30% 20%, rgba(120,140,210,0.35), rgba(0,0,0,0) 70%), radial-gradient(70% 40% at 80% 75%, rgba(190,110,150,0.25), rgba(0,0,0,0) 70%)' }} />
      <AbsoluteFill style={{ background: '#000', opacity: 1 - wake * 0.92 }} />
      <div style={{ position: 'absolute', top: 92, left: 0, right: 0, textAlign: 'center', color: '#fff', opacity: 0.35 + wake * 0.65 }}>
        <div style={{ fontSize: 20, fontWeight: 600, opacity: 0.85 }}>{T.lockDate}</div>
        <div style={{ fontFamily: '"Inter"', fontSize: 98, fontWeight: 600, letterSpacing: -2, lineHeight: 1.05, fontVariantNumeric: 'tabular-nums' }}>{T.lockTime}</div>
      </div>
      <div style={{ position: 'absolute', left: 14, right: 14, bottom: 96, display: 'flex', flexDirection: 'column-reverse', gap: 10 }}>
        {T.notifs.map((n, i) => {
          const p = prog(t, NOTIF_AT[i], 0.5, ease.out)
          if (p <= 0) return null
          return (
            <div
              key={i}
              style={{
                opacity: p,
                transform: `translateY(${(1 - p) * 60}px) scale(${0.94 + 0.06 * p})`,
                borderRadius: 22,
                padding: '12px 14px',
                background: 'rgba(58,56,66,0.78)',
                backdropFilter: 'blur(18px)',
                color: '#fff',
                display: 'flex',
                gap: 11
              }}
            >
              <ChatIcon size={38} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15 }}>
                  <span style={{ fontWeight: 600 }}>{n.group}</span>
                  <span style={{ opacity: 0.55, fontSize: 13 }}>现在</span>
                </div>
                <div style={{ fontSize: 15, lineHeight: 1.35, opacity: 0.92, marginTop: 2, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{n.body}</div>
              </div>
            </div>
          )
        })}
      </div>
      <div style={{ position: 'absolute', bottom: 10, left: 130, right: 130, height: 5, borderRadius: 3, background: 'rgba(255,255,255,0.7)', opacity: wake }} />
    </AbsoluteFill>
  )
}

// ---------- 0:08 – 0:10  typing at night ----------
function Typing(): ReactNode {
  const t = useAbs(S.typing[0])
  return (
    <AbsoluteFill>
      <Stock id="1781" from={1} brightness={0.8} progress={prog(t, S.typing[0], 2, (x) => x)} zoom={[1.08, 1.16]} />
      {nightCaption(T.stress1, S.typing[0] + 0.15, S.tabs[1] - 0.1)}
    </AbsoluteFill>
  )
}

// ---------- 0:10 – 0:12  tabs keep multiplying ----------
function Tabs(): ReactNode {
  const t = useAbs(S.tabs[0])
  const n = Math.min(T.tabs.length, 1 + Math.floor(Math.max(0, t - S.tabs[0]) / 0.13))
  const W = 1500
  const tabW = Math.max(96, Math.min(230, (W - 140) / n))
  const push = prog(t, S.tabs[0], 2, (x) => x)
  return (
    <AbsoluteFill style={{ background: '#08080a' }}>
      <AbsoluteFill style={{ filter: 'blur(20px) brightness(0.35)', transform: 'scale(1.1)' }}>
        <Stock id="1781" from={3} zoom={[1, 1]} />
      </AbsoluteFill>
      <div style={{ position: 'absolute', left: 210, top: 150, width: W, height: 840, borderRadius: 14, overflow: 'hidden', background: '#202124', boxShadow: '0 40px 90px rgba(0,0,0,0.6)', transform: `perspective(2600px) rotateX(4deg) scale(${0.97 + push * 0.04})`, fontFamily: FONT.sans }}>
        <div style={{ height: 50, background: '#121315', display: 'flex', alignItems: 'flex-end', paddingLeft: 92, gap: 2 }}>
          <div style={{ position: 'absolute', left: 18, top: 18, display: 'flex', gap: 8 }}>
            {['#ff5f57', '#febc2e', '#28c840'].map((c) => (
              <div key={c} style={{ width: 13, height: 13, borderRadius: 7, background: c }} />
            ))}
          </div>
          {T.tabs.slice(0, n).map((name, i) => {
            const active = i === n - 1
            const pop = prog(t, S.tabs[0] + i * 0.13, 0.18, ease.out)
            return (
              <div key={i} style={{ width: tabW, height: 38, borderRadius: '10px 10px 0 0', background: active ? '#35363a' : 'transparent', color: active ? '#e8eaed' : '#9aa0a6', fontSize: 15, display: 'flex', alignItems: 'center', gap: 8, padding: '0 12px', overflow: 'hidden', whiteSpace: 'nowrap', transform: `translateY(${(1 - pop) * 12}px)`, opacity: pop, borderRight: active ? 'none' : '1px solid #3c4043' }}>
                <span style={{ width: 16, height: 16, borderRadius: 4, flexShrink: 0, background: ['#e4572e', '#2f6fde', '#2bb24c', '#8e5cd9', '#2f6fde', '#e4572e', '#14a37f', '#c98b2b'][i % 8] }} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</span>
              </div>
            )
          })}
        </div>
        <div style={{ height: 46, background: '#35363a', display: 'flex', alignItems: 'center', padding: '0 18px' }}>
          <div style={{ flex: 1, height: 32, borderRadius: 16, background: '#202124', color: '#9aa0a6', fontSize: 15, display: 'flex', alignItems: 'center', padding: '0 16px' }}>{['canvas.instructure.com/courses', 'apclassroom.collegeboard.org', 'web.chat'][Math.min(2, Math.floor((n - 1) / 4))]}</div>
        </div>
        {/* page skeleton */}
        <div style={{ padding: 40, display: 'grid', gridTemplateColumns: '240px 1fr', gap: 36, opacity: 0.9 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {Array.from({ length: 9 }, (_, i) => (
              <div key={i} style={{ height: 18, width: `${60 + ((i * 37) % 35)}%`, borderRadius: 6, background: '#3a3b3f' }} />
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 20 }}>
            {Array.from({ length: 9 }, (_, i) => (
              <div key={i} style={{ height: 160, borderRadius: 12, background: '#2c2d31', borderTop: `6px solid ${['#8e5cd9', '#2f6fde', '#14a37f', '#c98b2b', '#e4572e', '#2f6fde'][i % 6]}` }} />
            ))}
          </div>
        </div>
      </div>
      {nightCaption(T.stress1, S.typing[0] + 0.15, S.tabs[1] - 0.1)}
    </AbsoluteFill>
  )
}

// ---------- 0:12 – 0:14  calculating grades by hand ----------
function Calc(): ReactNode {
  const t = useAbs(S.calc[0])
  return (
    <AbsoluteFill>
      <Stock id="50111" from={1.2} brightness={0.82} progress={prog(t, S.calc[0], 2, (x) => x)} zoom={[1.1, 1.2]} />
      {nightCaption(T.stress2, S.calc[0] + 0.15, S.calc[1] - 0.05)}
    </AbsoluteFill>
  )
}

// ---------- 0:14 – 0:16  every Sunday; fade to black before the logo ----------
function Sunday(): ReactNode {
  const t = useAbs(S.frustrated[0])
  const black = prog(t, 15.55, 0.5, ease.inOut)
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ opacity: 1 - black }}>
        <Stock id="144" from={2} progress={prog(t, S.frustrated[0], 2, (x) => x)} zoom={[1.05, 1.12]} />
      </AbsoluteFill>
      {nightCaption(T.stress3, S.frustrated[0] + 0.15, 15.7)}
    </AbsoluteFill>
  )
}

/** The whole night act (0 – 16.25 s): one grade, grain and vignette over every shot. */
export function NightAct(): ReactNode {
  const seq = (k: keyof typeof S, el: ReactNode, pad = 0): ReactNode => (
    <Sequence from={f(S[k][0])} durationInFrames={f(S[k][1] - S[k][0] + pad)} layout="none">
      <TimeBase.Provider value={S[k][0]}>
        <AbsoluteFill>{el}</AbsoluteFill>
      </TimeBase.Provider>
    </Sequence>
  )
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {seq('open', <Open />)}
      {seq('lock', <Lock />)}
      {seq('typing', <Typing />)}
      {seq('tabs', <Tabs />)}
      {seq('calc', <Calc />)}
      {seq('frustrated', <Sunday />)}
      <Vignette strength={0.6} />
      <Grain opacity={0.09} />
      <CrossDissolve at={S.lock[0]} />
    </AbsoluteFill>
  )
}

/** Brief dip to soften the cut from the moon to the phone. */
function CrossDissolve({ at }: { at: number }): ReactNode {
  const t = useTime()
  const o = keys(t, [[at - 0.25, 0], [at, 0.85], [at + 0.3, 0]], ease.inOut)
  return <AbsoluteFill style={{ background: '#000', opacity: o, zIndex: 48 }} />
}

export function PreloadNight(): ReactNode {
  return <Img src={staticFile('grain.png')} style={{ display: 'none' }} />
}
