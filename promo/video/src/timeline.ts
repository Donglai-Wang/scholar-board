// Timeline locked to the edited music (uplift-edit.wav, 120 BPM, first downbeat 0.25 s, bars of 2 s).
import { FPS } from './theme'

export const BEAT = 0.5
export const OFFSET = 0.25
/** Start of bar n (1-based), in seconds. */
export const bar = (n: number): number => OFFSET + (n - 1) * 2
/** Seconds → frames. */
export const f = (s: number): number => Math.round(s * FPS)

export const DURATION_S = 89.25

// Scene boundaries (seconds). Music: intro 0–8.25, build 8.25–16.25, full band 16.25, riser 46.25, climax 48.25, outro 82.25.
export const S = {
  open: [0, bar(3)],
  lock: [bar(3), bar(5)],
  typing: [bar(5), bar(6)],
  tabs: [bar(6), bar(7)],
  calc: [bar(7), bar(8)],
  frustrated: [bar(8), bar(9)],
  logo: [bar(9), bar(11)],
  today: [bar(11), bar(14)],
  capture: [bar(14), bar(17)],
  grades: [bar(17), bar(20)],
  notes: [bar(20), bar(23)],
  mistakes: [bar(23), bar(25)],
  agent: [bar(25), bar(29)],
  admissions: [bar(29), bar(34)],
  montage: [bar(34), bar(40)],
  sleep: [bar(40), bar(42)],
  end: [bar(42), DURATION_S]
} as const satisfies Record<string, readonly [number, number]>
