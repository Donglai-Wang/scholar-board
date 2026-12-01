// Lays out extracted reference frames (promo/research/ref2/f/NNN.jpg, one per second) as timestamped
// contact sheets: promo/research/ref2/sheet-N.png. Usage (from ScholarBoard): node promo/research/ref-sheet.mjs
import { _electron as electron } from 'playwright-core'
import electronPath from 'electron'
import fs from 'fs'
import os from 'os'
import path from 'path'

const dir = path.resolve(process.argv[2] ?? 'promo/research/ref2')
const frames = fs.readdirSync(path.join(dir, 'f')).filter((f) => f.endsWith('.jpg')).sort()
const per = Number(process.argv[3] ?? 24)
const cols = Number(process.argv[4] ?? 4)
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-ref-'))
const app = await electron.launch({ executablePath: electronPath, args: ['.'], env: { ...process.env, SB_USER_DATA: profile } })
const page = await app.firstWindow()
await page.setViewportSize({ width: 1920, height: 1000 })
for (let s = 0; s * per < frames.length; s++) {
  const cells = frames
    .slice(s * per, (s + 1) * per)
    .map((f) => {
      const b64 = fs.readFileSync(path.join(dir, 'f', f)).toString('base64')
      return `<figure><img src="data:image/jpeg;base64,${b64}"><figcaption>${Number(f.replace(/\.jpg$/, ''))}s</figcaption></figure>`
    })
    .join('')
  await page.setContent(
    `<html><body style="margin:0;background:#222;font:600 20px sans-serif;color:#ff0"><div style="display:grid;grid-template-columns:repeat(${cols},1fr);gap:4px;padding:4px">${cells}</div>` +
      `<style>figure{margin:0;position:relative}img{width:100%;display:block}figcaption{position:absolute;left:4px;top:2px;background:#000a;padding:0 4px}</style></body></html>`
  )
  await page.waitForFunction(() => [...document.images].every((i) => i.complete))
  await page.screenshot({ path: path.join(dir, `sheet-${s + 1}.png`), fullPage: true })
  console.log(`sheet-${s + 1}.png`)
}
await app.close()
fs.rmSync(profile, { recursive: true, force: true })
