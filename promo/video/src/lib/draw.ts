// Small helpers: seeded randomness and hand-drawn (wobbly) SVG paths.

export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Pt = [number, number]

/** Catmull-Rom spline through points → smooth SVG path. */
export function smoothPath(pts: Pt[]): string {
  if (pts.length < 2) return ''
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[i + 2] ?? p2
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += ` C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)}, ${c2[0].toFixed(1)} ${c2[1].toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`
  }
  return d
}

/** Samples a curve y = fn(x) (or a parametric fn) and adds a small hand tremor. */
export function handCurve(fn: (t: number) => Pt, seed: number, wobble = 2.2, steps = 28): string {
  const r = rng(seed)
  const pts: Pt[] = []
  for (let i = 0; i <= steps; i++) {
    const [x, y] = fn(i / steps)
    pts.push([x + (r() - 0.5) * wobble, y + (r() - 0.5) * wobble])
  }
  return smoothPath(pts)
}

/** A hand-drawn straight line (slight bow + tremor). */
export function handLine(a: Pt, b: Pt, seed: number, wobble = 1.8): string {
  const r = rng(seed)
  const bow = (r() - 0.5) * 6
  return handCurve((t) => {
    const x = a[0] + (b[0] - a[0]) * t
    const y = a[1] + (b[1] - a[1]) * t
    const nx = -(b[1] - a[1])
    const ny = b[0] - a[0]
    const len = Math.hypot(nx, ny) || 1
    const s = Math.sin(Math.PI * t) * bow
    return [x + (nx / len) * s, y + (ny / len) * s]
  }, seed + 7, wobble, 12)
}

export const clamp = (v: number, lo = 0, hi = 1): number => Math.max(lo, Math.min(hi, v))
