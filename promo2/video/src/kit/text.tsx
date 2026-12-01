// Text helpers: width estimates (so the dot can land on words) and big headlines.
import type { CSSProperties, ReactNode } from 'react'
import { useCurrentFrame } from 'remotion'
import { C, FONT } from '../theme'
import { springAt } from '../beat'
import { Pop } from './motion'

const isWide = (ch: string): boolean => /[　-鿿＀-￯【】“”]/.test(ch)
/** Rough rendered width of a string in px (CJK ≈ 1em, Latin ≈ 0.56em). */
export const estW = (text: string, size: number, latin = 0.56): number =>
  [...text].reduce((w, ch) => w + (isWide(ch) ? size : ch === ' ' ? size * 0.28 : /[A-Z]/.test(ch) ? size * 0.66 : size * latin), 0)

/** Headline that pops in by character and drops out. */
export function Headline({
  text,
  at,
  out,
  x = 960,
  y = 150,
  size = 76,
  serif = false,
  color = C.ink,
  accent,
  align = 'center',
  stagger = 2,
  style
}: {
  text: string
  at: number
  out?: number
  x?: number
  y?: number
  size?: number
  serif?: boolean
  color?: string
  accent?: string // substring drawn in the accent colour
  align?: 'center' | 'left'
  stagger?: number
  style?: CSSProperties
}): ReactNode {
  const frame = useCurrentFrame()
  if (frame < at) return null
  const gone = out !== undefined ? springAt(frame, out, { damping: 20, stiffness: 220 }) : 0
  if (gone > 0.98) return null
  const font = serif ? FONT.serif : FONT.sans
  const weight = serif ? 700 : 700
  const parts = accent && text.includes(accent) ? text.split(accent) : [text]
  return (
    <div
      style={{
        position: 'absolute',
        left: align === 'center' ? 0 : x,
        right: align === 'center' ? 0 : undefined,
        top: y,
        textAlign: align,
        opacity: 1 - gone,
        transform: `translateY(${-gone * 40}px) scale(${1 - gone * 0.08})`,
        ...style
      }}
    >
      {parts.length === 1 ? (
        <Pop text={text} at={at} size={size} weight={weight} font={font} color={color} stagger={stagger} />
      ) : (
        <>
          <Pop text={parts[0]} at={at} size={size} weight={weight} font={font} color={color} stagger={stagger} />
          <Pop text={accent!} at={at + parts[0].length * stagger} size={size} weight={weight} font={font} color={C.accent} stagger={stagger} />
          <Pop text={parts[1]} at={at + (parts[0].length + accent!.length) * stagger} size={size} weight={weight} font={font} color={color} stagger={stagger} />
        </>
      )}
    </div>
  )
}
