// Scene order and length in bars (4 beats). Everything inside a scene is timed in beats too,
// so the whole film re-times itself if the tempo of the soundtrack changes.
import { BAR, f } from './beat'

export const SCENES = [
  { id: 'opening', bars: 7 },
  { id: 'survey', bars: 6 },
  { id: 'logo', bars: 2 },
  { id: 'today', bars: 4 },
  { id: 'notice', bars: 5 },
  { id: 'grades', bars: 4 },
  { id: 'notes', bars: 6 },
  { id: 'agent', bars: 7 },
  { id: 'admissions', bars: 4 },
  { id: 'features', bars: 3 },
  { id: 'finale', bars: 7 }
] as const

export type SceneId = (typeof SCENES)[number]['id']

/** Start bar (0-based, relative to the film) of each scene. */
export const START: Record<SceneId, number> = (() => {
  const out = {} as Record<SceneId, number>
  let b = 0
  for (const s of SCENES) {
    out[s.id] = b
    b += s.bars
  }
  return out
})()

export const TOTAL_BARS = SCENES.reduce((a, s) => a + s.bars, 0)
/** The film starts on the first downbeat of the music (lead-in handled in the audio offset). */
export const sceneFrom = (id: SceneId): number => f(START[id] * BAR)
export const sceneLen = (id: SceneId): number => f((SCENES.find((s) => s.id === id)?.bars ?? 0) * BAR)
export const sceneStartSec = (id: SceneId): number => START[id] * BAR
export const TAIL_BEATS = 2 // a little air after the last bar
export const DURATION = f(TOTAL_BARS * BAR) + f((TAIL_BEATS * BAR) / 4)
