// Fonts: the app's typefaces (Inter, HarmonyOS Sans SC, Noto Serif SC), plus Caveat and LXGW WenKai
// for handwriting. Rendering waits until every glyph the film uses has loaded.
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import '@fontsource/inter/800.css'
import 'hos-font/Regular.css'
import 'hos-font/Medium.css'
import 'hos-font/Bold.css'
import 'hos-font/Black.css'
import '@fontsource/noto-serif-sc/500.css'
import '@fontsource/noto-serif-sc/700.css'
import '@fontsource/caveat/500.css'
import '@fontsource/caveat/700.css'
import 'lxgw-wenkai-webfont/lxgwwenkai-regular.css'
import { useEffect, useState, type ReactNode } from 'react'
import { continueRender, delayRender } from 'remotion'
import { ALL_TEXT } from './content'

const SPECS = [
  '400 40px "Inter"',
  '500 40px "Inter"',
  '600 40px "Inter"',
  '700 40px "Inter"',
  '800 40px "Inter"',
  '400 40px "HarmonyOS Sans SC"',
  '500 40px "HarmonyOS Sans SC"',
  '700 40px "HarmonyOS Sans SC"',
  '900 40px "HarmonyOS Sans SC"',
  '500 40px "Noto Serif SC"',
  '700 40px "Noto Serif SC"',
  '500 40px "Caveat"',
  '700 40px "Caveat"',
  '400 40px "LXGW WenKai"'
]

let ready: Promise<void> | null = null
const loadAll = (): Promise<void> => {
  ready ??= Promise.all(SPECS.map((s) => document.fonts.load(s, ALL_TEXT))).then(() => document.fonts.ready.then(() => undefined))
  return ready
}

export function FontGate({ children }: { children: ReactNode }): ReactNode {
  const [handle] = useState(() => delayRender('fonts'))
  const [ok, setOk] = useState(false)
  useEffect(() => {
    loadAll().then(() => {
      setOk(true)
      continueRender(handle)
    })
  }, [handle])
  return ok ? children : null
}
