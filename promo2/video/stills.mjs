// Renders review stills in one go: node stills.mjs name:frame name:frame …  → ../out/stills/<name>.png (half size)
import { bundle } from '@remotion/bundler'
import { renderStill, selectComposition } from '@remotion/renderer'
import path from 'path'
import fs from 'fs'

const BROWSER = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const out = path.resolve('../out/stills')
fs.mkdirSync(out, { recursive: true })
const jobs = process.argv.slice(2).map((a) => {
  const [name, frame] = a.split(':')
  return { name, frame: Number(frame) }
})
const comp = process.env.COMP ?? 'Promo'
const serveUrl = await bundle({
  entryPoint: path.resolve('src/index.ts'),
  webpackOverride: (c) => ({
    ...c,
    resolve: { ...c.resolve, alias: { ...(c.resolve?.alias ?? {}), 'hos-font': path.resolve('node_modules/harmonyos-sans-sc-webfont-splitted/dist') } }
  })
})
const composition = await selectComposition({ serveUrl, id: comp, browserExecutable: BROWSER, chromeMode: 'chrome-for-testing' })
for (const j of jobs) {
  await renderStill({ composition, serveUrl, frame: j.frame, output: path.join(out, `${j.name}.png`), scale: Number(process.env.SCALE ?? 0.5), browserExecutable: BROWSER, chromeMode: 'chrome-for-testing', overwrite: true })
  console.log('still', j.name, j.frame)
}
