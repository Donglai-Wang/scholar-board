import type { CSSProperties, ReactNode } from 'react'
import { AbsoluteFill, Img, OffthreadVideo, staticFile, useCurrentFrame } from 'remotion'

/** Moving film grain (a noise tile shifted every frame). */
export function Grain({ opacity = 0.07 }: { opacity?: number }): ReactNode {
  const frame = useCurrentFrame()
  // deterministic jitter per frame
  const x = ((frame * 7919) % 512) - 256
  const y = ((frame * 104729) % 512) - 256
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', opacity, mixBlendMode: 'overlay', overflow: 'hidden', zIndex: 50 }}>
      <div
        style={{
          position: 'absolute',
          inset: -512,
          backgroundImage: `url(${staticFile('grain.png')})`,
          backgroundSize: '512px 512px',
          transform: `translate(${x}px, ${y}px)`
        }}
      />
    </AbsoluteFill>
  )
}

export function Vignette({ strength = 0.55 }: { strength?: number }): ReactNode {
  return (
    <AbsoluteFill
      style={{
        pointerEvents: 'none',
        zIndex: 40,
        background: `radial-gradient(120% 95% at 50% 45%, rgba(0,0,0,0) 45%, rgba(0,0,0,${strength}) 100%)`
      }}
    />
  )
}

/** The night grade shared by stock clips and generated phone scenes, so they read as one film. */
export const NIGHT_FILTER = 'brightness(0.78) contrast(1.08) saturate(0.82) sepia(0.10)'
export const DAY_FILTER = 'brightness(1.02) contrast(1.02) saturate(0.92) sepia(0.06)'

export function Stock({
  id,
  from = 0,
  grade = 'night',
  zoom = [1.04, 1.12],
  progress = 0,
  style,
  playbackRate = 1,
  brightness = 1
}: {
  id: string
  from?: number
  grade?: 'night' | 'day'
  zoom?: [number, number]
  progress?: number
  style?: CSSProperties
  playbackRate?: number
  brightness?: number
}): ReactNode {
  const z = zoom[0] + (zoom[1] - zoom[0]) * progress
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#000' }}>
      <OffthreadVideo
        src={staticFile(`stock/${id}.mp4`)}
        startFrom={Math.round(from * 60)}
        muted
        playbackRate={playbackRate}
        style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${z})`, filter: `${grade === 'night' ? NIGHT_FILTER : DAY_FILTER} brightness(${brightness})`, ...style }}
      />
      {grade === 'night' && (
        <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(20,28,48,0.28), rgba(40,22,10,0.22))', mixBlendMode: 'soft-light' }} />
      )}
    </AbsoluteFill>
  )
}

export function Still({ src, style }: { src: string; style?: CSSProperties }): ReactNode {
  return <Img src={staticFile(src)} style={style} />
}
