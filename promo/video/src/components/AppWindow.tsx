import type { CSSProperties, ReactNode } from 'react'
import { AbsoluteFill, Img, staticFile } from 'remotion'
import { ease, keys, prog } from '../lib/anim'

export const APP_W = 1440
export const APP_H = 900
/** Screen px per app css px at zoom 1 (window shown 1560 px wide). */
export const S0 = 1560 / APP_W
/** Where the camera's focus point lands on screen. */
const ANCHOR = { x: 960, y: 660 }
/** Default framing: window centred, top edge at y = 300. */
export const HOME: Cam = [720, (ANCHOR.y - 300) / S0, 1]

export type Cam = [cx: number, cy: number, zoom: number]
export type CamKey = [t: number, cx: number, cy: number, zoom: number]
export type ShotKey = [t: number, src: string]

export function camAt(t: number, k: CamKey[]): Cam {
  const pick = (i: 1 | 2 | 3): [number, number][] => k.map((x) => [x[0], x[i]])
  // zoom eased slightly differently from position for a more natural push
  return [keys(t, pick(1), ease.inOut), keys(t, pick(2), ease.inOut), keys(t, pick(3), ease.inOut)]
}

/** The app window (macOS chrome) with screenshots that crossfade, framed by a camera. Children use app css px. */
export function AppWindow({
  t,
  shots,
  cam,
  dark = false,
  enterY = 0,
  opacity = 1,
  children,
  fade = 0.22
}: {
  t: number
  shots: ShotKey[]
  cam: Cam
  dark?: boolean
  enterY?: number
  opacity?: number
  children?: ReactNode
  fade?: number
}): ReactNode {
  const [cx, cy, z] = cam
  const s = S0 * z
  const left = ANCHOR.x - cx * s
  const top = ANCHOR.y - cy * s + enterY
  // which screenshots are visible: the latest started one fully, the previous fading out
  const started = shots.filter(([at]) => at <= t)
  const cur = started.length - 1
  return (
    <AbsoluteFill style={{ opacity }}>
      <div
        style={{
          position: 'absolute',
          left,
          top,
          width: APP_W,
          height: APP_H,
          transform: `scale(${s})`,
          transformOrigin: '0 0',
          borderRadius: 11,
          overflow: 'hidden',
          background: dark ? '#1f1e1c' : '#fbfaf8',
          boxShadow: dark
            ? '0 0 0 0.6px rgba(255,255,255,0.14), 0 30px 70px rgba(0,0,0,0.45)'
            : '0 0 0 0.6px rgba(0,0,0,0.16), 0 22px 60px rgba(60,45,30,0.16), 0 6px 18px rgba(60,45,30,0.08)'
        }}
      >
        {started.map(([at, src], i) => {
          if (i < cur - 1) return null
          const o = i === cur ? prog(t, at, fade, ease.soft) : 1
          return <Img key={src + at} src={staticFile(src)} style={{ position: 'absolute', inset: 0, width: APP_W, height: APP_H, opacity: i === 0 ? 1 : o }} />
        })}
        <TrafficLights />
        {children}
      </div>
    </AbsoluteFill>
  )
}

function TrafficLights(): ReactNode {
  const dot = (x: number, fill: string, edge: string): ReactNode => (
    <div style={{ position: 'absolute', left: x, top: 13, width: 12, height: 12, borderRadius: 6, background: fill, boxShadow: `inset 0 0 0 0.5px ${edge}` }} />
  )
  return (
    <>
      {dot(14, '#ff5f57', 'rgba(0,0,0,0.18)')}
      {dot(34, '#febc2e', 'rgba(0,0,0,0.16)')}
      {dot(54, '#28c840', 'rgba(0,0,0,0.16)')}
    </>
  )
}

/** macOS arrow pointer moving between points (app css px), with click feedback. */
export function Cursor({ t, path, clicks = [] }: { t: number; path: [number, number, number][]; clicks?: number[] }): ReactNode {
  if (!path.length || t < path[0][0] - 0.25) return null
  const x = keys(t, path.map((p) => [p[0], p[1]]), ease.inOut)
  const y = keys(t, path.map((p) => [p[0], p[2]]), ease.inOut)
  const press = clicks.reduce((m, c) => Math.max(m, 1 - Math.abs(t - c) / 0.09), 0)
  const last = path[path.length - 1][0]
  if (t > last + 0.45) return null
  const appear = prog(t, path[0][0] - 0.25, 0.25) * (1 - prog(t, last + 0.1, 0.3))
  return (
    <div style={{ position: 'absolute', left: x - 3, top: y - 2, opacity: appear, transform: `scale(${1 - 0.14 * Math.max(0, press)})`, transformOrigin: '3px 2px', zIndex: 60, filter: 'drop-shadow(0 1.5px 2px rgba(0,0,0,0.35))' }}>
      <svg width="20" height="28" viewBox="0 0 20 28">
        <path d="M2 1.5 L2 22.5 L7.2 17.6 L10.6 25.6 L14 24.1 L10.7 16.3 L17.6 16.3 Z" fill="#111" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
      {clicks.map((c) => {
        const p = prog(t, c, 0.5)
        if (t < c || p >= 1) return null
        return <div key={c} style={{ position: 'absolute', left: 3 - 22 * p, top: 2 - 22 * p, width: 44 * p, height: 44 * p, borderRadius: '50%', border: '2px solid rgba(182,90,56,0.55)', opacity: 1 - p }} />
      })}
    </div>
  )
}

/** A soft accent ring that draws attention to a region (app css px). */
export function Ring({ t, at, box, radius = 8, style }: { t: number; at: number; box: [number, number, number, number]; radius?: number; style?: CSSProperties }): ReactNode {
  const p = prog(t, at, 0.5)
  if (t < at) return null
  const [x, y, w, h] = box
  const grow = (1 - p) * 10
  return (
    <div
      style={{
        position: 'absolute',
        left: x - 4 - grow,
        top: y - 4 - grow,
        width: w + 8 + grow * 2,
        height: h + 8 + grow * 2,
        borderRadius: radius + 4,
        border: '2.5px solid #b65a38',
        boxShadow: '0 0 0 6px rgba(182,90,56,0.12)',
        opacity: p,
        zIndex: 55,
        ...style
      }}
    />
  )
}
