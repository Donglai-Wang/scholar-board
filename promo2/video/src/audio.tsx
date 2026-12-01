// Music + sound effects. Every cue is placed in beats inside its scene, so it stays on the grid.
import type { ReactNode } from 'react'
import { Audio, Sequence, staticFile, interpolate } from 'remotion'
import grid from './beatmap.json'
import { BEAT, f, FPS } from './beat'
import { T } from './content'
import { DURATION, sceneStartSec, type SceneId } from './timeline'

type Cue = [SceneId, number, string, number?] // scene, beat, sfx, volume

const typing = (scene: SceneId, from: number, beats: number, n: number, vol = 0.32): Cue[] =>
  Array.from({ length: n }, (_, i) => [scene, from + (i / n) * beats, `type${(i % 3) + 1}`, vol] as Cue)

const CUES: Cue[] = [
  // opening
  ...[0, 1, 2, 3].map((b) => ['opening', b, 'tick', 0.35] as Cue),
  ...typing('opening', 4, 4, T.ask.length),
  ['opening', 9, 'whoosh', 0.3],
  ['opening', 11, 'pop', 0.4],
  ...[12, 13, 14, 14.75, 15.5, 16, 16.5].map((b) => ['opening', b, 'pop-hi', 0.34] as Cue),
  ...Array.from({ length: 12 }, (_, i) => ['opening', 17 + i * 0.5, 'tick', 0.18 + i * 0.012] as Cue),
  ['opening', 23, 'whoosh', 0.35],
  ['opening', 24, 'thud', 0.75],
  ['opening', 24.75, 'pop-lo', 0.45],
  // survey
  ...[0, 8, 16].map((b) => ['survey', b, 'pop-lo', 0.5] as Cue),
  ...[1, 9, 17, 17.5, 18, 18.5].map((b) => ['survey', b, 'pop-hi', 0.36] as Cue),
  ...[4, 4.25, 4.5].map((b) => ['survey', b, 'click', 0.3] as Cue),
  ['survey', 12, 'swipe', 0.4],
  ['survey', 12.1, 'pop', 0.35],
  ['survey', 21, 'whoosh', 0.45],
  // logo
  ['logo', 0, 'whoosh', 0.5],
  ['logo', 1.5, 'pop-lo', 0.5],
  ['logo', 2.5, 'pop', 0.45],
  ['logo', 3, 'whoosh', 0.25],
  ['logo', 4, 'ding', 0.55],
  ['logo', 4, 'thud', 0.6],
  ['logo', 5, 'pop-hi', 0.35],
  // today
  ['today', 0, 'pop', 0.4],
  ['today', 1, 'whoosh', 0.4],
  ...[5, 5.5, 6, 6.5].map((b) => ['today', b, 'pop-hi', 0.3] as Cue),
  ...[9, 9.5, 10].map((b) => ['today', b, 'pop', 0.28] as Cue),
  ['today', 10, 'thud', 0.45],
  // notice
  ['notice', 0, 'whoosh', 0.35],
  ...[3, 4, 5, 6].map((b) => ['notice', b, 'swipe', 0.38] as Cue),
  ...[3, 4, 5, 6].map((b) => ['notice', b, 'tick', 0.3] as Cue),
  ['notice', 7, 'pop', 0.4],
  ['notice', 7.5, 'whoosh', 0.3],
  ['notice', 8, 'pop-hi', 0.38],
  ['notice', 9.5, 'pop-hi', 0.38],
  ['notice', 10, 'pop-lo', 0.4],
  ['notice', 17, 'check', 0.45],
  // grades
  ...[1, 2, 3, 4, 5].map((b) => ['grades', b, 'pop', 0.36] as Cue),
  ['grades', 2.4, 'swipe', 0.4],
  ['grades', 6.6, 'confirm', 0.42],
  ['grades', 8, 'whoosh', 0.35],
  ...[10, 11, 12].map((b) => ['grades', b, 'tick', 0.35] as Cue),
  // notes
  ['notes', 0, 'whoosh', 0.35],
  ['notes', 1, 'tick', 0.35],
  ['notes', 2, 'shutter', 0.6],
  ['notes', 3, 'swipe', 0.3],
  ...[3.6, 4.2, 4.8, 5.4].map((b) => ['notes', b, 'pop-hi', 0.26] as Cue),
  ['notes', 6, 'whoosh', 0.32],
  ['notes', 8, 'whoosh', 0.32],
  ['notes', 8.5, 'pop-lo', 0.4],
  ...[9, 10, 11, 12].map((b) => ['notes', b, 'pop', 0.32] as Cue),
  ['notes', 14, 'whoosh', 0.35],
  ['notes', 17, 'click', 0.45],
  ['notes', 17, 'pop-lo', 0.35],
  ['notes', 18, 'confirm', 0.4],
  ['notes', 19, 'pop-hi', 0.38],
  // agent
  ...typing('agent', 1, 5, T.agentAsk.length, 0.28),
  ['agent', 7, 'whoosh', 0.35],
  ...[9, 10, 11, 12].map((b) => ['agent', b, 'pop-hi', 0.34] as Cue),
  ['agent', 14, 'pop', 0.42],
  ['agent', 20, 'click', 0.5],
  ['agent', 20, 'confirm', 0.45],
  ['agent', 21, 'whoosh', 0.35],
  ['agent', 22, 'pop-lo', 0.45],
  ['agent', 23, 'pop-lo', 0.45],
  // admissions
  ['admissions', 0.5, 'swipe', 0.3],
  ...[2, 2.8, 3.6, 4.4, 5.2, 6].map((b) => ['admissions', b, 'pop-hi', 0.36] as Cue),
  ['admissions', 8, 'whoosh', 0.38],
  ...[10, 11.2, 12.2, 13.2].map((b) => ['admissions', b, 'tick', 0.36] as Cue),
  ['admissions', 15, 'ding', 0.4],
  // features
  ...Array.from({ length: 12 }, (_, i) => ['features', i * 0.5, i % 2 ? 'pop-hi' : 'pop', 0.3] as Cue),
  ['features', 8, 'pop-lo', 0.45],
  ['features', 11, 'whoosh', 0.4],
  // finale
  ['finale', 0, 'thud', 0.55],
  ...[0.5, 0.75, 1, 1.25, 1.5, 1.75].map((b) => ['finale', b, 'pop-hi', 0.24] as Cue),
  ...[0, 1, 2, 3, 4, 5].map((i) => ['finale', 2.5 + i * 0.5, 'check', 0.4] as Cue),
  ['finale', 7, 'whoosh', 0.35],
  ['finale', 10, 'thud', 0.6],
  ['finale', 13, 'pop-lo', 0.45],
  ['finale', 14, 'pop-hi', 0.4],
  ['finale', 15, 'ding', 0.6],
  ['finale', 15, 'thud', 0.5],
  ['finale', 16.5, 'pop', 0.35],
  ['finale', 18, 'pop-hi', 0.3]
]

export function Soundtrack({ music = true, sfx = true }: { music?: boolean; sfx?: boolean }): ReactNode {
  const fadeOut = f(BEAT * 6)
  return (
    <>
      {music && (
        <Audio
          src={staticFile('music/track.mp3')}
          startFrom={f(grid.musicStart)}
          volume={(fr) => 0.72 * interpolate(fr, [0, 8, DURATION - fadeOut, DURATION], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })}
        />
      )}
      {sfx &&
        CUES.map(([scene, b, name, vol], i) => (
          <Sequence key={i} from={Math.round((sceneStartSec(scene) + b * BEAT) * FPS)} durationInFrames={f(1.6)} layout="none">
            <Audio src={staticFile(`sfx/${name}.wav`)} volume={vol ?? 0.4} />
          </Sequence>
        ))}
    </>
  )
}
