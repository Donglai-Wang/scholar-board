import type { ReactNode } from 'react'
import { Composition } from 'remotion'
import { FPS } from './beat'
import { Promo } from './Promo'
import { DURATION } from './timeline'

export function Root(): ReactNode {
  return <Composition id="Promo" component={Promo} width={1920} height={1080} fps={FPS} durationInFrames={DURATION} />
}
