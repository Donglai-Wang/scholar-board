// Generic contact sheet: node promo/research/sheet.mjs <dir> <out.png> [columns]
import { _electron as electron } from 'playwright-core'
import electronPath from 'electron'
import fs from 'fs'
import os from 'os'
import path from 'path'

const [dir, out, colsArg] = process.argv.slice(2)
const cols = Number(colsArg ?? 6)
const files = fs.readdirSync(dir).filter((f) => /\.(png|jpe?g)$/i.test(f)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
const cells = files
  .map((f) => {
    const mime = f.endsWith('.png') ? 'image/png' : 'image/jpeg'
    return `<figure><img src="data:${mime};base64,${fs.readFileSync(path.join(dir, f)).toString('base64')}"><figcaption>${f}</figcaption></figure>`
  })
  .join('')
const html = `<html><body style="margin:0;background:#222;color:#eee;font:13px sans-serif"><div style="display:grid;grid-template-columns:repeat(${cols},1fr);gap:6px;padding:6px">${cells}</div><style>figure{margin:0}img{width:100%;display:block;max-height:420px;object-fit:contain;background:#000}figcaption{padding:2px 0}</style></body></html>`
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-sheet-'))
const app = await electron.launch({ executablePath: electronPath, args: ['.'], cwd: path.resolve('.'), env: { ...process.env, SB_USER_DATA: profile } })
const page = await app.firstWindow()
await page.setViewportSize({ width: 1800, height: 1000 })
await page.setContent(html)
await page.waitForFunction(() => [...document.images].every((i) => i.complete))
await page.screenshot({ path: out, fullPage: true })
await app.close()
fs.rmSync(profile, { recursive: true, force: true })
console.log(`${files.length} images → ${out}`)
