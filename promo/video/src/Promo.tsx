import type { ReactNode } from 'react'
import { AbsoluteFill, Audio, Sequence, staticFile } from 'remotion'
import { EndCard, Montage, Sleep } from './scenes/Finale'
import { NightAct } from './scenes/Night'
import { Logo, ProductAct, withBase } from './scenes/Product'
import { f, S } from './timeline'

const scene = (start: number, end: number, el: ReactNode): ReactNode => (
  <Sequence from={f(start)} durationInFrames={f(end - start)} layout="none">
    <AbsoluteFill>{withBase(start, el)}</AbsoluteFill>
  </Sequence>
)

/** [time (s), sound, volume, max length (s), offset into the file (s)] */
const SFX: [number, string, number, number?, number?][] = [
  [4.75, 'message-pop', 0.55],
  [5.75, 'message-pop', 0.55],
  [6.75, 'message-pop', 0.6],
  [8.3, 'laptop-typing', 0.2, 1.9, 0.6],
  ...Array.from({ length: 11 }, (_, i): [number, string, number] => [10.25 + 0.13 * (i + 1), 'dry-pop', 0.05]),
  [15.85, 'soft-sweep', 0.32],
  [27.0, 'dry-pop', 0.22],
  [27.4, 'dry-pop', 0.3],
  [28.6, 'dry-pop', 0.2],
  [29.25, 'mouse-click', 0.32],
  [30.3, 'mouse-click', 0.32],
  [34.25, 'mouse-click', 0.32],
  [40.08, 'camera-shutter', 0.5],
  [48.85, 'laptop-typing', 0.2, 2.3, 0.4],
  [53.62, 'mouse-click', 0.34],
  [53.86, 'confirm-tone', 0.26],
  [81.7, 'light-switch', 0.6]
]

export function Promo(): ReactNode {
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Sequence from={0} durationInFrames={f(S.logo[0])} layout="none">
        <NightAct />
      </Sequence>
      {scene(S.logo[0], S.today[0], <Logo />)}
      {scene(S.today[0], S.montage[0], <ProductAct />)}
      {scene(S.montage[0], S.sleep[0], <Montage />)}
      {scene(S.sleep[0], S.end[0], <Sleep />)}
      {scene(S.end[0], S.end[1], <EndCard />)}

      <Audio src={staticFile('music/uplift-edit.wav')} volume={0.9} />
      {SFX.map(([at, name, vol, len, offset], i) => (
        <Sequence key={i} from={f(at)} durationInFrames={len ? f(len) : undefined} layout="none">
          <Audio src={staticFile(`sfx/${name}.mp3`)} volume={vol} startFrom={offset ? f(offset) : 0} />
        </Sequence>
      ))}
    </AbsoluteFill>
  )
}
