// The film: scenes in sequence on the beat grid, plus music and sound effects.
import type { ReactNode } from 'react'
import { AbsoluteFill, Sequence } from 'remotion'
import { Soundtrack } from './audio'
import { FontGate } from './fonts'
import { DURATION, sceneFrom, sceneLen, sceneStartSec, type SceneId } from './timeline'
import { Opening } from './scenes/s01-opening'
import { Survey } from './scenes/s02-survey'
import { Logo } from './scenes/s03-logo'
import { Today } from './scenes/s04-today'
import { Notice } from './scenes/s05-notice'
import { Grades } from './scenes/s06-grades'
import { Notes } from './scenes/s07-notes'
import { Agent } from './scenes/s08-agent'
import { Admissions } from './scenes/s09-admissions'
import { Features } from './scenes/s10-features'
import { Finale } from './scenes/s11-finale'

const REGISTRY: Partial<Record<SceneId, (p: { start: number }) => ReactNode>> = {
  opening: Opening,
  survey: Survey,
  logo: Logo,
  today: Today,
  notice: Notice,
  grades: Grades,
  notes: Notes,
  agent: Agent,
  admissions: Admissions,
  features: Features,
  finale: Finale
}

export function Promo(): ReactNode {
  return (
    <FontGate>
      <AbsoluteFill style={{ background: '#FBFAF8' }}>
        {(Object.keys(REGISTRY) as SceneId[]).map((id) => {
          const S = REGISTRY[id]!
          return (
            <Sequence key={id} from={sceneFrom(id)} durationInFrames={id === 'finale' ? DURATION - sceneFrom(id) : sceneLen(id)} name={id}>
              <S start={sceneStartSec(id)} />
            </Sequence>
          )
        })}
        <Soundtrack />
      </AbsoluteFill>
    </FontGate>
  )
}
