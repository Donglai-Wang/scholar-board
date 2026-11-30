// Renders review stills at the given times (seconds) into promo/research/review/, then a contact sheet.
// Usage (from promo/video): node stills.mjs 17.5 21.5 ...
import { bundle } from '@remotion/bundler'
import { renderStill, selectComposition } from '@remotion/renderer'
import fs from 'fs'
import path from 'path'

const times = process.argv.slice(2).map(Number)
const outDir = path.resolve('../research/review')
fs.rmSync(outDir, { recursive: true, force: true })
fs.mkdirSync(outDir, { recursive: true })
const browserExecutable = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const serveUrl = await bundle({
  entryPoint: path.resolve('src/index.ts'),
  webpackOverride: (c) => ({
    ...c,
    resolve: { ...c.resolve, alias: { ...(c.resolve?.alias ?? {}), 'hos-font': path.resolve('node_modules/harmonyos-sans-sc-webfont-splitted/dist') } }
  })
})
const composition = await selectComposition({ serveUrl, id: 'Promo', browserExecutable, chromeMode: 'chrome-for-testing' })
for (const s of times) {
  const frame = Math.round(s * composition.fps)
  await renderStill({ composition, serveUrl, frame, output: path.join(outDir, `t${String(s).padStart(5, '0')}.jpg`), imageFormat: 'jpeg', jpegQuality: 85, scale: 0.5, browserExecutable, chromeMode: 'chrome-for-testing' })
  console.log('still', s)
}
