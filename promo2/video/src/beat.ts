// The beat grid of the soundtrack drives every animation. Values come from promo2/music (beatmap.json).
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import grid from './beatmap.json'

export const FPS = 60
export const BPM: number = grid.bpm
export const OFFSET: number = grid.offset // seconds of the first downbeat
export const BEAT = 60 / BPM
export const BAR = BEAT * 4
export const ACCENTS: number[] = grid.accents ?? [] // strong hits (seconds), e.g. drops

/** Seconds → frames. */
export const f = (s: number): number => Math.round(s * FPS)
/** Seconds of beat n (0 = first downbeat). Fractions allowed (0.5 = an eighth note later). */
export const beat = (n: number): number => OFFSET + n * BEAT
/** Seconds of the start of bar n (1-based). */
export const bar = (n: number): number => OFFSET + (n - 1) * BAR
/** Frames of beat n inside a scene (every scene starts on a downbeat). Fractions allowed. */
export const lb = (n: number): number => Math.round(n * BEAT * FPS)

/** Decaying pulse after each beat (1 on the beat → 0), sharper on downbeats. */
export function pulseAt(t: number, decay = 7): { p: number; down: number; index: number } {
  const x = (t - OFFSET) / BEAT
  if (x < 0) return { p: 0, down: 0, index: -1 }
  const index = Math.floor(x)
  const since = (x - index) * BEAT
  const p = Math.exp(-since * decay)
  return { p, down: index % 4 === 0 ? p : 0, index }
}

/** Global time in seconds (scenes pass their start so pulses stay locked to the song). */
export function useSongTime(sceneStart = 0): number {
  const frame = useCurrentFrame()
  return sceneStart + frame / FPS
}

/** A spring that starts exactly at local frame `at`; snappy by default. */
export function useHit(at: number, cfg: { damping?: number; stiffness?: number; mass?: number } = {}): number {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  return spring({ frame: frame - at, fps, config: { damping: cfg.damping ?? 12, stiffness: cfg.stiffness ?? 180, mass: cfg.mass ?? 0.6 } })
}

export const springAt = (frame: number, at: number, cfg: { damping?: number; stiffness?: number; mass?: number } = {}): number =>
  spring({ frame: frame - at, fps: FPS, config: { damping: cfg.damping ?? 12, stiffness: cfg.stiffness ?? 180, mass: cfg.mass ?? 0.6 } })

/** Linear 0→1 between two local frames, clamped. */
export const ramp = (frame: number, a: number, b: number): number =>
  interpolate(frame, [a, b], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })

/** Ease-in-out cubic. */
export const ease = (x: number): number => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
export const easeOut = (x: number): number => 1 - Math.pow(1 - x, 3)
export const easeIn = (x: number): number => x * x * x
