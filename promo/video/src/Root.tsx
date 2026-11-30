import type { ReactNode } from 'react'
import { Composition, Still } from 'remotion'
import { FontGate } from './fonts'
import { NotebookPhoto } from './scenes/Notebook'
import { FPS } from './theme'
import { DURATION_S } from './timeline'
import { Promo } from './Promo'
import { Cover16x9, Cover3x4 } from './scenes/Covers'

const gated = (C: () => ReactNode) =>
  function Gated(): ReactNode {
    return (
      <FontGate>
        <C />
      </FontGate>
    )
  }

export function Root(): ReactNode {
  return (
    <>
      <Composition id="Promo" component={gated(Promo)} durationInFrames={Math.round(DURATION_S * FPS)} fps={FPS} width={1920} height={1080} />
      <Still id="NotebookPhoto" component={gated(NotebookPhoto)} width={1800} height={2400} />
      <Still id="Cover16x9" component={gated(Cover16x9)} width={1920} height={1080} />
      <Still id="Cover3x4" component={gated(Cover3x4)} width={1080} height={1440} />
    </>
  )
}
