import type { ReactNode } from 'react'
import { AbsoluteFill, Img, Sequence, staticFile } from 'remotion'
import { AppWindow, camAt, Cursor, HOME, Ring, type CamKey, type ShotKey } from '../components/AppWindow'
import { Stock } from '../components/Film'
import { Caption } from '../components/Text'
import { T } from '../content'
import { ease, prog } from '../lib/anim'
import { TimeBase, useAbsTime } from '../lib/time'
import { C, FONT } from '../theme'
import { f, S } from '../timeline'
import { CameraShot, ChatCopy } from './Phones'

const STAGE = 'radial-gradient(110% 90% at 50% 30%, #f6f4ef 0%, #ece9e2 100%)'
const H = HOME
const app = (n: string): string => `app/${n}.png`

// ---------------- screenshots on the window, in absolute seconds ----------------
const SHOTS: ShotKey[] = [
  [S.today[0], app('today')],
  [28.25, app('capture-empty')],
  [28.6, app('capture-filled')],
  [29.45, app('capture-result')],
  [30.45, app('planner-after')],
  [S.grades[0], app('grades')],
  [34.45, app('grades-panel')],
  [40.25, app('photo-preview')],
  [40.85, app('note-figure')],
  [42.25, app('mindmap')],
  [43.25, app('quiz')],
  [S.mistakes[0], app('quiz-wrong')],
  [46.25, app('mistakes')],
  [47.25, app('weak')],
  [S.agent[0], app('agent-empty')],
  [51.4, app('agent-answer')],
  [53.85, app('agent-added')],
  [54.35, app('planner-blocks')],
  [S.admissions[0], app('adm-overview')],
  [58.25, app('adm-schools')],
  [60.25, app('adm-school')],
  [62.25, app('adm-roadmap')],
  [64.25, app('adm-roadmap-2')]
]

// ---------------- camera: [t, cx, cy, zoom] in app css px ----------------
const CAM: CamKey[] = [
  [20.25, ...H],
  [22.25, ...H],
  [23.0, 840, 230, 1.6],
  [24.25, 840, 230, 1.6],
  [25.0, 840, 405, 1.6],
  [26.25, 840, 405, 1.6],
  [28.25, 720, 300, 1.85],
  [29.3, 720, 300, 1.85],
  [29.75, 720, 235, 1.9],
  [30.45, 720, 235, 1.9],
  [31.1, 760, 250, 2.2],
  [32.24, 760, 250, 2.2],
  [32.25, ...H],
  [32.6, ...H],
  [33.3, 560, 255, 2.0],
  [33.8, 560, 255, 2.0],
  [34.15, 720, 430, 1.12],
  [34.55, 720, 430, 1.12],
  [35.3, 1150, 235, 2.25],
  [40.24, 1150, 235, 2.25],
  [40.25, 720, 420, 1.15],
  [40.8, 720, 420, 1.15],
  [41.35, 808, 430, 1.75],
  [42.24, 808, 430, 1.75],
  [42.25, 900, 470, 1.3],
  [43.24, 900, 470, 1.3],
  [43.25, 840, 330, 1.6],
  [44.24, 840, 330, 1.6],
  [44.25, 820, 420, 1.55],
  [46.24, 820, 420, 1.55],
  [46.25, 840, 360, 1.6],
  [47.24, 840, 360, 1.6],
  [47.25, 840, 340, 1.6],
  [48.24, 840, 340, 1.6],
  [48.25, 1240, 700, 2.3],
  [51.3, 1240, 700, 2.3],
  [51.9, 1240, 520, 2.2],
  [54.3, 1240, 520, 2.2],
  [55.0, 680, 522, 2.35],
  [56.24, 680, 522, 2.35],
  [56.25, ...H],
  [56.6, ...H],
  [57.6, 840, 330, 1.35],
  [58.24, 840, 330, 1.35],
  [58.25, 900, 340, 1.75],
  [60.24, 900, 340, 1.75],
  [60.25, 1000, 260, 2.0],
  [62.24, 1000, 260, 2.0],
  [62.25, 840, 480, 1.35],
  [64.24, 840, 470, 1.38],
  [64.25, 840, 470, 1.38],
  [66.25, 840, 420, 1.42]
]

function Window(): ReactNode {
  const t = useAbsTime()
  const enterY = (1 - prog(t, S.today[0], 0.95, ease.out)) * 760
  const typing = TYPE_FRAMES.filter(([at]) => at <= t).at(-1)
  return (
    <AppWindow t={t} shots={SHOTS} cam={camAt(t, CAM)} enterY={enterY}>
      {/* typing into Scholar AI: only the input region changes between frames */}
      {typing && t < 51.4 && (
        <Img src={staticFile(`app/agent-type-${typing[1]}.png`)} style={{ position: 'absolute', left: 1042, top: 789, width: 397, height: 74 }} />
      )}
      <Cursor
        t={t}
        path={[
          [28.75, 880, 600],
          [29.15, 973, 462],
          [29.9, 973, 462],
          [30.25, 1040, 324],
          [30.45, 1040, 324]
        ]}
        clicks={[29.25, 30.3]}
      />
      {t < 30.6 ? null : null}
      <Cursor t={t} path={[[33.85, 760, 640], [34.15, 380, 660], [34.4, 380, 660]]} clicks={[34.25]} />
      <Cursor t={t} path={[[52.9, 1330, 760], [53.5, 1119, 625], [53.9, 1119, 625]]} clicks={[53.62]} />
      {t >= 30.45 && t < 32.25 && (
        <>
          <Ring t={t} at={30.9} box={[515, 240, 157, 22]} radius={4} />
          <Ring t={t} at={31.1} box={[852, 240, 156, 22]} radius={4} />
        </>
      )}
      {t >= 35.2 && t < 38.25 && <Ring t={t} at={35.5} box={[1012, 194, 420, 26]} radius={4} />}
      {t >= 54.35 && t < 56.25 && (
        <>
          <Ring t={t} at={55.0} box={[514, 492, 159, 61]} radius={4} />
          <Ring t={t} at={55.2} box={[683, 492, 159, 61]} radius={4} />
        </>
      )}
    </AppWindow>
  )
}

// typing frames: [time, frame suffix]
const TYPE_STEPS = ['02', '04', '06', '08', '10', '12', '15', '18', '21', '24', '27', '30', '33', '40']
const TYPE_FRAMES: [number, string][] = TYPE_STEPS.map((s, i) => [48.85 + i * 0.16, s])

/** Light scrim behind the captions so they stay legible over zoomed UI. */
function Scrim(): ReactNode {
  return <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(240,238,232,0.98) 0%, rgba(240,238,232,0.94) 24%, rgba(240,238,232,0) 37%)', zIndex: 15 }} />
}

function Captions(): ReactNode {
  return (
    <>
      <Caption head={T.today1} sub={T.today2} at={20.45} subAt={20.95} out={25.95} />
      <Caption head={T.capture1} sub={T.capture2} at={26.4} subAt={29.35} out={32.0} />
      <Caption head={T.grades1} at={32.4} out={34.2} />
      <Caption head={T.grades2} at={34.5} out={38.05} />
      <Caption head={T.notes1} sub={T.notes2} at={38.4} subAt={40.6} out={44.05} />
      <Caption head={T.mistakes1} sub={T.mistakes2} at={44.4} subAt={44.95} out={48.05} />
      <Caption head={T.agent1} sub={T.agent2} at={48.4} subAt={53.3} out={56.05} />
      <Caption head={T.admHead} sub={T.admSub} at={56.4} subAt={56.9} out={62.0} />
      <Caption head={T.adm1} sub={T.adm2} at={62.35} subAt={63.25} out={66.1} size={84} />
    </>
  )
}

/** Full-screen interludes over the window (phone, stock), with short dissolves. */
function Interlude({ from, to, children }: { from: number; to: number; children: ReactNode }): ReactNode {
  const t = useAbsTime()
  const o = Math.min(prog(t, from, 0.16, ease.soft), 1 - prog(t, to - 0.14, 0.14, ease.soft))
  if (t < from || t > to) return null
  return <AbsoluteFill style={{ opacity: o, zIndex: 10 }}>{children}</AbsoluteFill>
}

export function ProductAct(): ReactNode {
  return (
    <AbsoluteFill style={{ background: STAGE }}>
      <Window />
      <Interlude from={26.25} to={28.3}>
        <ChatCopy start={26.25} />
      </Interlude>
      <Interlude from={38.25} to={39.3}>
        <Sequence from={f(38.25 - S.today[0])} layout="none">
          <Stock id="50109" from={0.6} grade="day" zoom={[1.08, 1.14]} progress={0.5} />
        </Sequence>
      </Interlude>
      <Interlude from={39.25} to={40.3}>
        <CameraShot start={39.25} shutter={40.1} />
      </Interlude>
      <Scrim />
      <Captions />
    </AbsoluteFill>
  )
}

// ---------------- Logo (0:16 – 0:20) ----------------
export function Logo(): ReactNode {
  const t = useAbsTime()
  const a = S.logo[0]
  const icon = prog(t, a, 0.9, ease.out)
  const leave = prog(t, 19.7, 0.5, ease.inOut)
  return (
    <AbsoluteFill style={{ background: STAGE, justifyContent: 'center', alignItems: 'center', fontFamily: FONT.sans }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', transform: `translateY(${-leave * 120}px)`, opacity: 1 - leave }}>
        <Img src={staticFile('icon.png')} style={{ width: 230, height: 230, opacity: icon, transform: `scale(${0.82 + 0.18 * icon})`, filter: `blur(${(1 - icon) * 8}px)` }} />
        <div style={{ marginTop: 18, fontSize: 104, fontWeight: 700, letterSpacing: -2, color: C.text, opacity: prog(t, a + 0.35, 0.7), transform: `translateY(${(1 - prog(t, a + 0.35, 0.7)) * 24}px)` }}>{T.brand}</div>
        <div style={{ marginTop: 10, fontSize: 44, fontWeight: 500, color: C.text2, opacity: prog(t, a + 0.85, 0.7), transform: `translateY(${(1 - prog(t, a + 0.85, 0.7)) * 18}px)` }}>{T.tagline}</div>
      </div>
    </AbsoluteFill>
  )
}

export function withBase(start: number, el: ReactNode): ReactNode {
  return <TimeBase.Provider value={start}>{el}</TimeBase.Provider>
}
