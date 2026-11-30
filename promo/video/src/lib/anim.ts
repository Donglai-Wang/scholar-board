import { Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion'

export const ease = {
  out: Easing.bezier(0.16, 1, 0.3, 1), // Apple-like decelerate
  inOut: Easing.bezier(0.65, 0, 0.35, 1),
  in: Easing.bezier(0.7, 0, 0.84, 0),
  soft: Easing.bezier(0.33, 1, 0.68, 1)
}

/** Current time in seconds (absolute, or relative inside a Sequence). */
export function useTime(): number {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  return frame / fps
}

/** 0→1 between t0 and t0+dur with an easing. */
export function prog(t: number, t0: number, dur: number, e = ease.out): number {
  return interpolate(t, [t0, t0 + dur], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: e })
}

/** Fade in at a, hold, fade out ending at b. */
export function window01(t: number, a: number, b: number, fadeIn = 0.4, fadeOut = 0.35): number {
  return Math.min(prog(t, a, fadeIn, ease.out), 1 - prog(t, b - fadeOut, fadeOut, ease.inOut))
}

/** Piecewise keyframes: [[time, value], ...] eased segment by segment. */
export function keys(t: number, k: [number, number][], e = ease.inOut): number {
  if (t <= k[0][0]) return k[0][1]
  for (let i = 0; i < k.length - 1; i++) {
    const [t0, v0] = k[i]
    const [t1, v1] = k[i + 1]
    if (t <= t1) return v0 + (v1 - v0) * e((t - t0) / (t1 - t0 || 1))
  }
  return k[k.length - 1][1]
}

export const lerp = (a: number, b: number, p: number): number => a + (b - a) * p
