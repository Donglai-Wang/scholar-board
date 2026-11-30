// Renders a contact sheet of free-license Mixkit clip thumbnails: promo/research/video/contact-sheet.png
import { _electron as electron } from 'playwright-core'
import electronPath from 'electron'
import fs from 'fs'
import os from 'os'
import path from 'path'

const dir = 'promo/research/video'
const vids = JSON.parse(fs.readFileSync(path.join(dir, 'videos.json'), 'utf8')).filter((v) => !v.license?.includes('Restricted') && /\/videos\/\d+\//.test(v.url))
const id = (v) => v.url.split('/videos/')[1].split('/')[0]
const cells = vids
  .map((v) => `<figure><img src="data:image/jpeg;base64,${fs.readFileSync(path.join(dir, "thumbs", id(v) + ".jpg")).toString("base64")}"><figcaption><b>${id(v)}</b> ${v.name}</figcaption></figure>`)
  .join('')
const html = `<html><body style="margin:0;background:#fff;font:12px sans-serif"><div style="display:grid;grid-template-columns:repeat(6,1fr);gap:6px;padding:6px">${cells}</div>
<style>figure{margin:0}img{width:100%;aspect-ratio:16/9;object-fit:cover;display:block}figcaption{height:30px;overflow:hidden}</style></body></html>`
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-sheet-'))
const app = await electron.launch({ executablePath: electronPath, args: ['.'], env: { ...process.env, SB_USER_DATA: profile } })
const page = await app.firstWindow()
await page.setViewportSize({ width: 1800, height: 1000 })
await page.setContent(html)
await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 60000 })
await page.screenshot({ path: path.join(dir, 'contact-sheet.png'), fullPage: true })
console.log(vids.length, 'clips')
await app.close()
fs.rmSync(profile, { recursive: true, force: true })
