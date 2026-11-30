// Generates build/icon-mac.png (1024×1024, Apple's icon grid: 824px rounded square, 100px margin)
// from the same design as build/icon.png. Run after a build: node scripts/make-mac-icon.mjs
import { _electron as electron } from 'playwright-core'
import electronPath from 'electron'
import fs from 'fs'
import os from 'os'
import path from 'path'

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-icon-'))
const app = await electron.launch({ executablePath: electronPath, args: ['.'], env: { ...process.env, SB_USER_DATA: profile } })
const page = await app.firstWindow()
await page.waitForLoadState('domcontentloaded')

const src = 'data:image/png;base64,' + fs.readFileSync('build/icon.png').toString('base64')
const dataUrl = await page.evaluate(async (src) => {
  // Sample the colours of the existing icon so both platforms match.
  const img = new Image()
  img.src = src
  await img.decode()
  const probe = document.createElement('canvas')
  probe.width = img.width
  probe.height = img.height
  const p = probe.getContext('2d', { willReadFrequently: true })
  p.drawImage(img, 0, 0)
  const px = (x, y) => {
    const d = p.getImageData(Math.round(x * img.width), Math.round(y * img.height), 1, 1).data
    return `rgb(${d[0]},${d[1]},${d[2]})`
  }
  const bg = px(0.5, 0.12)
  // the dot: brightest saturated pixel in the lower-right quadrant
  let dot = 'rgb(214,120,86)'
  let best = -1
  for (let y = Math.round(img.height * 0.55); y < img.height * 0.85; y++)
    for (let x = Math.round(img.width * 0.55); x < img.width * 0.85; x++) {
      const d = p.getImageData(x, y, 1, 1).data
      const sat = d[0] - d[2]
      if (sat > best) {
        best = sat
        dot = `rgb(${d[0]},${d[1]},${d[2]})`
      }
    }
  const ink = '#F4F1EA'

  await document.fonts.load('500 560px "Noto Serif SC"', 'S')
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 1024
  const g = c.getContext('2d')
  const x0 = 100, size = 824, r = 185
  // soft drop shadow, as in Apple's template
  g.save()
  g.shadowColor = 'rgba(0,0,0,0.28)'
  g.shadowBlur = 28
  g.shadowOffsetY = 12
  g.beginPath()
  g.roundRect(x0, x0, size, size, r)
  g.fillStyle = bg
  g.fill()
  g.restore()
  // the "S."
  g.fillStyle = ink
  g.font = '500 560px "Noto Serif SC", "Times New Roman", serif'
  g.textAlign = 'center'
  g.textBaseline = 'alphabetic'
  g.fillText('S', 470, 712)
  g.beginPath()
  g.arc(668, 680, 44, 0, Math.PI * 2)
  g.fillStyle = dot
  g.fill()
  return c.toDataURL('image/png')
}, src)

fs.writeFileSync('build/icon-mac.png', Buffer.from(dataUrl.split(',')[1], 'base64'))
console.log('wrote build/icon-mac.png')
await app.close()
fs.rmSync(profile, { recursive: true, force: true })
