// Original line-art student avatars (fictional), drawn in the app's ink with a terracotta accent.
import type { ReactNode } from 'react'
import { useCurrentFrame } from 'remotion'
import { C } from '../theme'

type Kind = 0 | 1 | 2 | 3

const HAIR: Record<Kind, ReactNode> = {
  // short hair with a side part
  0: <path d="M18 44 C16 22 34 12 50 13 C67 14 82 24 81 44 C74 33 62 27 48 30 C38 32 27 36 18 44 Z" fill={C.ink} />,
  // long hair
  1: <path d="M14 70 C8 40 22 12 50 12 C78 12 92 40 86 70 C84 58 80 46 76 38 C66 30 36 30 24 38 C20 46 16 58 14 70 Z" fill={C.ink} />,
  // curly top
  2: (
    <g fill={C.ink}>
      {[20, 32, 44, 56, 68, 80].map((x, i) => (
        <circle key={i} cx={x} cy={i % 2 ? 22 : 28} r={11} />
      ))}
      <rect x={16} y={24} width={68} height={12} rx={6} />
    </g>
  ),
  // bun + bangs
  3: (
    <g fill={C.ink}>
      <circle cx={50} cy={8} r={9} />
      <path d="M20 42 C20 22 34 14 50 14 C66 14 80 22 80 42 C72 34 62 30 50 31 C40 31 28 35 20 42 Z" />
    </g>
  )
}

/** A friendly face; blinks occasionally and nods on the beat via `bob`. */
export function Avatar({ kind = 0, size = 96, bob = 0, mood = 'calm' }: { kind?: Kind; size?: number; bob?: number; mood?: 'calm' | 'worried' | 'happy' }): ReactNode {
  const frame = useCurrentFrame()
  const blink = (frame + kind * 37) % 150 < 5
  const mouth =
    mood === 'happy' ? <path d="M38 66 Q50 76 62 66" stroke={C.ink} strokeWidth={3.2} fill="none" strokeLinecap="round" /> : mood === 'worried' ? <path d="M39 70 Q50 63 61 70" stroke={C.ink} strokeWidth={3.2} fill="none" strokeLinecap="round" /> : <path d="M41 67 Q50 71 59 67" stroke={C.ink} strokeWidth={3.2} fill="none" strokeLinecap="round" />
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: 'visible', transform: `translateY(${-bob * 6}px) rotate(${bob * (kind % 2 ? 3 : -3)}deg)` }}>
      <circle cx={50} cy={50} r={47} fill="#fff" stroke={C.ink} strokeWidth={3} />
      <ellipse cx={50} cy={53} rx={30} ry={33} fill="#fff" stroke={C.ink} strokeWidth={3} />
      {HAIR[kind]}
      {blink ? (
        <>
          <path d="M36 50 h8" stroke={C.ink} strokeWidth={3} strokeLinecap="round" />
          <path d="M56 50 h8" stroke={C.ink} strokeWidth={3} strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx={40} cy={50} r={3.6} fill={C.ink} />
          <circle cx={60} cy={50} r={3.6} fill={C.ink} />
        </>
      )}
      {mood === 'worried' && (
        <>
          <path d="M34 41 l10 3" stroke={C.ink} strokeWidth={2.6} strokeLinecap="round" />
          <path d="M66 41 l-10 3" stroke={C.ink} strokeWidth={2.6} strokeLinecap="round" />
        </>
      )}
      <circle cx={30} cy={60} r={5} fill={C.accent} opacity={0.28} />
      <circle cx={70} cy={60} r={5} fill={C.accent} opacity={0.28} />
      {mouth}
    </svg>
  )
}
