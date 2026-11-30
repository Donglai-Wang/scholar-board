import type { ReactNode } from 'react'
import { AbsoluteFill } from 'remotion'
import { NOTEBOOK } from '../content'
import { handCurve, handLine, rng } from '../lib/draw'
import { FONT } from '../theme'

const INK = '#1d2a55'
const RED = '#b23a2e'

/** A spiral notebook page with handwritten AP Micro notes and a cost-curve graph. Size: 1500 × 2000. */
export function NotebookPage(): ReactNode {
  const W = 1500
  const H = 2000
  const rule = 66
  const top = 250
  const r = rng(11)
  return (
    <div style={{ position: 'relative', width: W, height: H, background: '#fbf8ef', overflow: 'hidden' }}>
      {/* paper grain */}
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, opacity: 0.5 }}>
        <filter id="grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" seed="4" />
          <feColorMatrix values="0 0 0 0 0.45  0 0 0 0 0.40  0 0 0 0 0.30  0 0 0 0.10 0" />
        </filter>
        <rect width={W} height={H} filter="url(#grain)" />
      </svg>
      {/* ruled lines + margin */}
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
        {Array.from({ length: Math.floor((H - top) / rule) + 1 }, (_, i) => (
          <line key={i} x1={0} x2={W} y1={top + i * rule} y2={top + i * rule} stroke="#9fb7d6" strokeWidth={2} opacity={0.55} />
        ))}
        <line x1={170} x2={170} y1={0} y2={H} stroke="#e08a87" strokeWidth={2.5} opacity={0.7} />
        {/* spiral holes along the top */}
        {Array.from({ length: 21 }, (_, i) => (
          <g key={i}>
            <ellipse cx={60 + i * 69} cy={58} rx={15} ry={17} fill="#2a2520" opacity={0.9} />
            <path d={`M ${48 + i * 69} 20 C ${40 + i * 69} 44, ${44 + i * 69} 70, ${60 + i * 69} 74`} stroke="#b9b4ab" strokeWidth={6} fill="none" strokeLinecap="round" />
          </g>
        ))}
      </svg>

      {/* title */}
      <div style={{ position: 'absolute', left: 200, top: top - rule + 8, fontFamily: FONT.hand, fontWeight: 700, fontSize: 74, color: INK, transform: 'rotate(-0.8deg)', letterSpacing: 0.5 }}>{NOTEBOOK.title}</div>
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
        <path d={handLine([200, top + 18], [1250, top + 8], 3)} stroke={INK} strokeWidth={4} fill="none" strokeLinecap="round" />
      </svg>

      {/* notes */}
      {NOTEBOOK.lines.map((l, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: 205 + (r() - 0.5) * 8,
            top: top + rule * (i + 2) - 52 + (r() - 0.5) * 4,
            fontFamily: FONT.hand,
            fontWeight: 500,
            fontSize: 58,
            color: INK,
            whiteSpace: 'pre',
            transform: `rotate(${(r() - 0.5) * 0.9}deg)`,
            opacity: 0.93
          }}
        >
          {l}
        </div>
      ))}
      {/* highlighter on "MR = MC" */}
      <div style={{ position: 'absolute', left: 570, top: top + rule * 3 - 48, width: 250, height: 46, background: 'rgba(250,222,70,0.45)', transform: 'rotate(-1deg)', mixBlendMode: 'multiply', borderRadius: 6 }} />
      {/* aside, circled in red */}
      <div style={{ position: 'absolute', left: 1140, top: top + rule * 6 - 40, fontFamily: FONT.hand, fontWeight: 700, fontSize: 60, color: RED, transform: 'rotate(-6deg)' }}>{NOTEBOOK.aside}</div>
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
        <path d={handCurve((t) => [1225 + Math.cos(t * Math.PI * 2.1) * 130, top + rule * 6 - 2 + Math.sin(t * Math.PI * 2.1) * 52], 21, 3, 40)} stroke={RED} strokeWidth={3.5} fill="none" />
      </svg>

      {/* graph */}
      <Graph x={260} y={top + rule * 10} w={1000} h={760} />
    </div>
  )
}

function Graph({ x, y, w, h }: { x: number; y: number; w: number; h: number }): ReactNode {
  const ox = x
  const oy = y + h
  const pr = y + h * 0.42 // price line
  const qx = x + w * 0.574 // Q*: where MC meets P = MR
  // MC passes through the minimum points of AVC (0.42, 0.20) and ATC (0.50, 0.36)
  const mc = (t: number): [number, number] => {
    const xx = 0.18 + 0.46 * t
    return [ox + w * xx, oy - h * (0.11 + 6.25 * Math.pow(xx - 0.3, 2))]
  }
  const atc = (t: number): [number, number] => {
    const xx = 0.08 + 0.84 * t
    return [ox + w * xx, oy - h * (0.36 + 1.55 * Math.pow(xx - 0.5, 2))]
  }
  const avc = (t: number): [number, number] => {
    const xx = 0.06 + 0.8 * t
    return [ox + w * xx, oy - h * (0.2 + 1.35 * Math.pow(xx - 0.42, 2))]
  }
  const lab = (s: string, lx: number, ly: number, color = INK, size = 52): ReactNode => (
    <text x={lx} y={ly} fontFamily='Caveat' fontWeight={700} fontSize={size} fill={color}>
      {s}
    </text>
  )
  return (
    <svg width={1500} height={2000} style={{ position: 'absolute', inset: 0 }}>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d={handLine([ox, y - 20], [ox, oy], 31)} stroke={INK} strokeWidth={5} />
        <path d={handLine([ox, oy], [ox + w + 40, oy], 32)} stroke={INK} strokeWidth={5} />
        <path d={handCurve(mc, 41, 2.4)} stroke="#2c56a8" strokeWidth={5} />
        <path d={handCurve(atc, 42, 2.4)} stroke="#2f7a4f" strokeWidth={5} />
        <path d={handCurve(avc, 43, 2.4)} stroke="#6b5aa6" strokeWidth={4.5} />
        <path d={handLine([ox, pr], [ox + w, pr], 44)} stroke={RED} strokeWidth={5} />
        <path d={handLine([qx, pr], [qx, oy], 45, 1)} stroke={INK} strokeWidth={3.5} strokeDasharray="14 12" />
      </g>
      {lab(NOTEBOOK.labels[0], ox - 50, y + 10)}
      {lab(NOTEBOOK.labels[1], ox + w + 50, oy + 18)}
      {lab(NOTEBOOK.labels[2], mc(1)[0] + 14, mc(1)[1] + 10, '#2c56a8')}
      {lab(NOTEBOOK.labels[3], atc(1)[0] + 14, atc(1)[1] + 30, '#2f7a4f')}
      {lab(NOTEBOOK.labels[4], avc(1)[0] + 14, avc(1)[1] + 40, '#6b5aa6')}
      {lab(NOTEBOOK.labels[5], ox + w + 18, pr + 16, RED)}
      {lab(NOTEBOOK.labels[6], qx - 26, oy + 64)}
    </svg>
  )
}

/** The page photographed on a desk under a warm lamp, framed like a phone photo (3:4). */
export function NotebookPhoto(): ReactNode {
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(120% 90% at 30% 20%, #5a4535 0%, #3a2c22 45%, #1e1712 100%)', overflow: 'hidden' }}>
      {/* desk grain */}
      <svg width="100%" height="100%" style={{ position: 'absolute', inset: 0, opacity: 0.35 }}>
        <filter id="wood">
          <feTurbulence type="fractalNoise" baseFrequency="0.004 0.12" numOctaves="3" seed="9" />
          <feColorMatrix values="0 0 0 0 0.2  0 0 0 0 0.13  0 0 0 0 0.08  0 0 0 0.9 0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#wood)" />
      </svg>
      <div style={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -48%) perspective(2600px) rotateX(9deg) rotateZ(-2.2deg) scale(1.08)', boxShadow: '0 40px 80px rgba(0,0,0,0.55), 0 8px 18px rgba(0,0,0,0.35)' }}>
        <NotebookPage />
      </div>
      {/* lamp light falling off towards the bottom right, plus a soft vignette */}
      <AbsoluteFill style={{ background: 'radial-gradient(90% 70% at 28% 18%, rgba(255,236,200,0.16) 0%, rgba(255,236,200,0) 55%), radial-gradient(130% 100% at 50% 40%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.45) 100%)', mixBlendMode: 'normal' }} />
      {/* sensor noise */}
      <svg width="100%" height="100%" style={{ position: 'absolute', inset: 0, opacity: 0.18, mixBlendMode: 'overlay' }}>
        <filter id="noise">
          <feTurbulence type="fractalNoise" baseFrequency="1.2" numOctaves="2" seed="3" />
        </filter>
        <rect width="100%" height="100%" filter="url(#noise)" />
      </svg>
    </AbsoluteFill>
  )
}
