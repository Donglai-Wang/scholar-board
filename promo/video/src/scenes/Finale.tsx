import type { ReactNode } from 'react'
import { AbsoluteFill, Img, staticFile } from 'remotion'
import { Grain, Stock, Vignette } from '../components/Film'
import { Reveal } from '../components/Text'
import { T } from '../content'
import { ease, prog } from '../lib/anim'
import { useAbsTime } from '../lib/time'
import { C, FONT } from '../theme'
import { S } from '../timeline'

const STAGE = 'radial-gradient(110% 90% at 50% 30%, #f6f4ef 0%, #ece9e2 100%)'
const shot = (n: string): string => staticFile(`app/${n}.png`)

function Frame({ src, w, dark, style, windows }: { src: string; w: number; dark?: boolean; style?: React.CSSProperties; windows?: boolean }): ReactNode {
  const k = w / 1440
  return (
    <div style={{ position: 'absolute', width: w, height: 900 * k, borderRadius: 11 * k, overflow: 'hidden', background: dark ? '#1f1e1c' : '#fbfaf8', boxShadow: dark ? '0 0 0 1px rgba(255,255,255,0.12), 0 30px 70px rgba(0,0,0,0.35)' : '0 0 0 0.6px rgba(0,0,0,0.16), 0 24px 60px rgba(60,45,30,0.18)', ...style }}>
      <Img src={src} style={{ width: '100%', height: '100%' }} />
      {!windows && (
        <div style={{ position: 'absolute', left: 14 * k, top: 13 * k, display: 'flex', gap: 8 * k }}>
          {['#ff5f57', '#febc2e', '#28c840'].map((c) => (
            <div key={c} style={{ width: 12 * k, height: 12 * k, borderRadius: 6 * k, background: c }} />
          ))}
        </div>
      )}
      {windows && (
        <div style={{ position: 'absolute', right: 0, top: 0, height: 40 * k, display: 'flex', background: dark ? '#1f1e1c' : '#fbfaf8' }}>
          {['—', '☐', '✕'].map((g) => (
            <div key={g} style={{ width: 46 * k, display: 'flex', alignItems: 'center', justifyContent: 'center', color: dark ? '#a6a39c' : '#6e6b65', fontSize: 13 * k }}>{g}</div>
          ))}
        </div>
      )}
    </div>
  )
}

// ---------------- feature wall (1:06 – 1:10) ----------------
const WALL = ['today', 'dark-grades', 'planner-blocks', 'note-figure', 'dark-today', 'mindmap', 'adm-schools', 'dark-planner', 'quiz-wrong', 'adm-roadmap', 'grades-panel', 'dark-admissions']
function Wall({ t }: { t: number }): ReactNode {
  const a = S.montage[0]
  const p = prog(t, a, 4, (x) => x)
  const w = 620
  return (
    <AbsoluteFill style={{ background: STAGE, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: 960, top: 540, transform: `translate(-50%, -50%) perspective(2400px) rotateX(22deg) rotateZ(-9deg) scale(${1.05 + p * 0.1}) translateX(${-60 + p * 120}px)` }}>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(4, ${w}px)`, gap: 36, width: w * 4 + 36 * 3 }}>
          {WALL.map((n, i) => {
            const d = prog(t, a + 0.06 * i, 0.7, ease.out)
            return (
              <div key={n} style={{ position: 'relative', height: (900 * w) / 1440, opacity: d, transform: `translateY(${(1 - d) * 60}px)` }}>
                <Frame src={shot(n)} w={w} dark={n.startsWith('dark')} />
              </div>
            )
          })}
        </div>
      </div>
      <AbsoluteFill style={{ background: 'radial-gradient(48% 34% at 50% 50%, rgba(246,244,239,0.92) 0%, rgba(246,244,239,0.75) 55%, rgba(246,244,239,0) 100%)' }} />
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', fontFamily: FONT.sans }}>
        <Reveal at={a + 0.3}>
          <div style={{ fontSize: 88, fontWeight: 700, color: C.text, textAlign: 'center', letterSpacing: -0.5 }}>{T.montage1}</div>
        </Reveal>
        <Reveal at={a + 0.9}>
          <div style={{ fontSize: 112, fontWeight: 800, color: C.accent, textAlign: 'center', marginTop: 8 }}>{T.montage2}</div>
        </Reveal>
      </AbsoluteFill>
    </AbsoluteFill>
  )
}

// ---------------- beat cuts (1:10 – 1:14) ----------------
const CUTS = ['today', 'dark-grades', 'planner-blocks', 'note-figure', 'dark-today', 'mindmap', 'adm-schools', 'dark-admissions']
function Cuts({ t }: { t: number }): ReactNode {
  const a = S.montage[0] + 4
  const i = Math.min(CUTS.length - 1, Math.max(0, Math.floor((t - a) / 0.5)))
  const local = t - a - i * 0.5
  const n = CUTS[i]
  const dark = n.startsWith('dark')
  const w = 1640
  return (
    <AbsoluteFill style={{ background: dark ? '#141312' : STAGE }}>
      <div style={{ position: 'absolute', left: 960 - w / 2, top: 540 - (900 * w) / 1440 / 2 - 10, transform: `scale(${1.0 + local * 0.05})` }}>
        <Frame src={shot(n)} w={w} dark={dark} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 34, display: 'flex', justifyContent: 'center' }}>
        <div style={{ padding: '10px 26px', borderRadius: 999, background: dark ? 'rgba(236,234,228,0.92)' : 'rgba(44,43,40,0.88)', color: dark ? C.text : '#fbfaf8', fontFamily: FONT.sans, fontSize: 34, fontWeight: 600 }}>{T.montageLabels[i]}</div>
      </div>
    </AbsoluteFill>
  )
}

// ---------------- Windows · macOS (1:14 – 1:18) ----------------
function Platforms({ t }: { t: number }): ReactNode {
  const a = S.montage[0] + 8
  const p1 = prog(t, a, 0.9, ease.out)
  const p2 = prog(t, a + 0.25, 0.9, ease.out)
  const drift = prog(t, a, 4, (x) => x)
  return (
    <AbsoluteFill style={{ background: STAGE, overflow: 'hidden' }}>
      <Frame src={shot('dark-today')} w={980} dark windows style={{ left: 820 + drift * 20, top: 330 - drift * 6, opacity: p2, transform: `translateY(${(1 - p2) * 80}px)` }} />
      <Frame src={shot('today')} w={980} style={{ left: 140 - drift * 20, top: 400 + drift * 6, opacity: p1, transform: `translateY(${(1 - p1) * 80}px)` }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 90, textAlign: 'center', fontFamily: FONT.sans }}>
        <Reveal at={a + 0.2}>
          <div style={{ fontFamily: '"Inter", sans-serif', fontSize: 92, fontWeight: 700, color: C.text, letterSpacing: -1 }}>{T.platforms}</div>
        </Reveal>
      </div>
    </AbsoluteFill>
  )
}

export function Montage(): ReactNode {
  const t = useAbsTime()
  const a = S.montage[0]
  if (t < a + 4) return <Wall t={t} />
  if (t < a + 8) return <Cuts t={t} />
  return <Platforms t={t} />
}

// ---------------- lamp, lights out (1:18 – 1:22) ----------------
export function Sleep(): ReactNode {
  const t = useAbsTime()
  const a = S.sleep[0]
  const tilt = prog(t, a, 3.0, ease.inOut)
  const off = prog(t, 81.72, 0.12, (x) => x)
  const black = prog(t, 81.85, 0.4, ease.soft)
  const inP = prog(t, a, 0.5, ease.soft)
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ opacity: inP * (1 - black), filter: `brightness(${1 - off * 0.85})` }}>
        <Stock id="1793" from={2.6} zoom={[1.0, 1.04]} progress={tilt} brightness={0.95} style={{ objectPosition: `50% ${12 + tilt * 70}%` }} />
      </AbsoluteFill>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 800, textAlign: 'center', fontFamily: FONT.sans, zIndex: 45 }}>
        <Reveal at={a + 0.8} out={81.55}>
          <div style={{ fontSize: 66, fontWeight: 700, color: C.nightText, textShadow: '0 2px 24px rgba(0,0,0,0.6)' }}>{T.sleep}</div>
        </Reveal>
      </div>
      <Vignette strength={0.55} />
      <Grain opacity={0.08} />
    </AbsoluteFill>
  )
}

// ---------------- end card (1:22 – 1:29) ----------------
export function EndCard(): ReactNode {
  const t = useAbsTime()
  const a = S.end[0]
  const icon = prog(t, a + 0.35, 1.0, ease.out)
  const fadeOut = prog(t, 88.55, 0.7, ease.inOut)
  return (
    <AbsoluteFill style={{ background: '#0e0d0c', justifyContent: 'center', alignItems: 'center', fontFamily: FONT.sans, opacity: 1 - fadeOut }}>
      <Img src={staticFile('icon.png')} style={{ width: 170, height: 170, opacity: icon, transform: `scale(${0.85 + 0.15 * icon})` }} />
      <Reveal at={a + 0.75}>
        <div style={{ marginTop: 14, fontSize: 84, fontWeight: 700, color: C.nightText, letterSpacing: -1.5 }}>{T.brand}</div>
      </Reveal>
      <Reveal at={a + 1.1}>
        <div style={{ marginTop: 6, fontSize: 38, fontWeight: 500, color: C.nightText2 }}>{T.tagline}</div>
      </Reveal>
      <Reveal at={a + 1.9}>
        <div style={{ marginTop: 56, fontSize: 34, fontWeight: 600, color: C.nightText, textAlign: 'center' }}>{T.endLine1}</div>
      </Reveal>
      <Reveal at={a + 2.2}>
        <div style={{ marginTop: 14, fontSize: 26, fontWeight: 500, color: C.nightText2, textAlign: 'center' }}>{T.endLine2}</div>
      </Reveal>
      <Reveal at={a + 3.0}>
        <div style={{ marginTop: 40, fontSize: 36, fontWeight: 700, color: C.darkAccent, display: 'flex', alignItems: 'center', gap: 12 }}>
          <svg width="34" height="34" viewBox="0 0 24 24">
            <path d="M12 20.5s-7.5-4.4-7.5-10.1A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 7.5 2.8c0 5.7-7.5 10.1-7.5 10.1z" fill={C.darkAccent} />
          </svg>
          {T.endLine3}
        </div>
      </Reveal>
      <Grain opacity={0.06} />
    </AbsoluteFill>
  )
}
