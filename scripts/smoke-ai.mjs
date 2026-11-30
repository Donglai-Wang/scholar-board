// AI end-to-end test against real DeepSeek / Zhipu APIs. Needs a build with keys embedded:
//   npx electron-vite build --mode contest && node scripts/smoke-ai.mjs
import { _electron as electron } from 'playwright-core'
import electronPath from 'electron'
import fs from 'fs'
import os from 'os'
import { execFileSync } from 'child_process'
import path from 'path'

const out = path.resolve('scripts/out')
fs.mkdirSync(out, { recursive: true })
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-ai-'))
let photo = path.resolve(process.argv[2] ?? 'fixtures/private/micro-sideways.jpg')

// Without the private notebook photo (e.g. on CI), draw a sample page of Micro notes.
// On macOS it is saved as HEIC, the iPhone default, so the HEIC import path is exercised too.
async function makeNoteFixture(page) {
  const dataUrl = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 1400
    c.height = 1800
    const g = c.getContext('2d')
    g.fillStyle = '#fbf8ef'
    g.fillRect(0, 0, c.width, c.height)
    g.strokeStyle = '#c9d6e8'
    for (let y = 160; y < c.height; y += 56) g.fillRect(0, y, c.width, 2)
    g.fillStyle = '#1d2a4a'
    g.font = '600 58px "Comic Sans MS", "Chalkboard SE", cursive'
    g.fillText('AP Micro  Unit 4 - Perfect Competition', 70, 120)
    g.font = '42px "Comic Sans MS", "Chalkboard SE", cursive'
    const lines = [
      '1. Price taker: P = MR = AR (horizontal demand)',
      '2. Profit max where MR = MC',
      '3. Short run: if P < AVC  ->  shut down',
      '    if AVC < P < ATC  ->  produce, loss',
      '    if P > ATC  ->  economic profit',
      '4. Long run: firms enter / exit until',
      '    P = min ATC, economic profit = 0',
      '5. Allocative efficiency: P = MC',
      '    Productive efficiency: P = min ATC'
    ]
    lines.forEach((l, i) => g.fillText(l, 80, 220 + i * 56))
    // side-by-side graph
    const ox = 160, oy = 1600
    g.lineWidth = 4
    g.strokeStyle = '#1d2a4a'
    g.beginPath(); g.moveTo(ox, 820); g.lineTo(ox, oy); g.lineTo(ox + 1000, oy); g.stroke()
    g.fillText('P', ox - 50, 850); g.fillText('Q', ox + 1010, oy + 10)
    g.strokeStyle = '#b4472b'
    g.beginPath(); g.moveTo(ox, 1200); g.lineTo(ox + 950, 1200); g.stroke()
    g.fillText('P = MR', ox + 820, 1180)
    g.strokeStyle = '#2b6cb4'
    g.beginPath(); g.moveTo(ox + 150, 1450); g.quadraticCurveTo(ox + 450, 1500, ox + 800, 900); g.stroke()
    g.fillText('MC', ox + 800, 890)
    g.strokeStyle = '#2b8a4b'
    g.beginPath(); g.moveTo(ox + 120, 980); g.quadraticCurveTo(ox + 520, 1500, ox + 900, 1000); g.stroke()
    g.fillText('ATC', ox + 900, 990)
    return c.toDataURL('image/png')
  })
  const png = path.join(out, 'fixture-note.png')
  fs.writeFileSync(png, Buffer.from(dataUrl.split(',')[1], 'base64'))
  if (process.platform !== 'darwin') return png
  const heic = path.join(out, 'fixture-note.heic')
  try {
    execFileSync('sips', ['-s', 'format', 'heic', png, '--out', heic], { stdio: 'ignore' })
    return heic
  } catch {
    return png
  }
}

const app = await electron.launch({ executablePath: electronPath, args: ['.'], env: { ...process.env, SB_USER_DATA: profile } })
const page = await app.firstWindow()
// The UI follows the system language; the tests click Chinese labels, so pin it (CI Macs run in English).
await page.evaluate(() => localStorage.setItem('sb.locale', 'zh-CN'))
await page.reload()
if (!fs.existsSync(photo)) photo = await makeNoteFixture(page)
console.log('photo fixture:', path.basename(photo))
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
const t0 = Date.now()
const log = (s) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${s}`)
const shot = async (name) => {
  await page.waitForTimeout(400)
  await page.screenshot({ path: path.join(out, `${name}.png`) })
  log(`shot ${name}`)
}

await page.getByText('体验演示数据').click()
await page.locator('#main-scroll').waitFor()

// 1. Daily brief
await page.getByText('今日简报').waitFor()
await page.waitForFunction(() => !document.body.innerText.includes('正在思考'), null, { timeout: 30000 })
await shot('20-brief')

// 2. Capture a teacher notice
await page.keyboard.press('ControlOrMeta+3')
await page.getByRole('button', { name: 'AI 识别通知' }).click()
await page.locator('textarea').fill(
  '【AP Physics C】同学们，下周二交 Lab Report: Rotational Inertia（Canvas 提交）。下周四第8节 Unit 5 Rotation 小测，带计算器。周末复习 torque 和 moment of inertia。'
)
await page.getByRole('button', { name: '识别' }).click()
await page.getByRole('button', { name: /添加 \d+ 项/ }).waitFor({ timeout: 30000 })
await shot('21-capture')
await page.getByRole('button', { name: /添加 \d+ 项/ }).click()
await page.waitForTimeout(800)
await shot('22-planner-after-capture')

// 3. Photo → note
await page.keyboard.press('ControlOrMeta+4')
await page.getByRole('button', { name: '拍照转笔记' }).first().click()
await page.locator('input[type=file]').setInputFiles(photo)
await page.getByRole('button', { name: '开始识别' }).waitFor()
await shot('23-photo-preview')
await page.getByRole('button', { name: '开始识别' }).click()
await page.waitForTimeout(5000)
await shot('24-photo-running')
await page.getByText('已转成笔记').waitFor({ timeout: 120000 })
await page.waitForTimeout(2500)
await shot('25-photo-note')
await page.locator('#main-scroll').evaluate(() => {})
await page.mouse.wheel(0, 1400)
await page.waitForTimeout(600)
await shot('25b-photo-note-scrolled')

// 4. Organize the transcription
await page.getByRole('button', { name: '整理笔记' }).click()
await page.getByRole('button', { name: '替换原笔记' }).and(page.locator(':not([disabled])')).waitFor({ timeout: 120000 })
await shot('26-organize')
await page.getByRole('button', { name: '替换原笔记' }).click()
await page.waitForTimeout(1500)
await shot('27-organized-note')

// 5. Mind map + quiz from it
await page.getByRole('button', { name: '思维导图' }).click()
await page.locator('.sb-mindmap svg g.markmap-node').first().waitFor({ timeout: 60000 })
await page.waitForTimeout(1200)
await shot('28-mindmap')
await page.getByRole('button', { name: '生成练习' }).click()
await page.getByRole('button', { name: '生成', exact: true }).click()
await page.getByRole('button', { name: '提交' }).waitFor({ timeout: 90000 })
await shot('29-quiz')
await page.locator('main button').filter({ hasText: /^B/ }).first().click()
await page.getByRole('button', { name: '提交' }).click()
await shot('30-quiz-answered')

// 6. Agent plans study time
await page.keyboard.press('ControlOrMeta+j')
await page.getByPlaceholder(/问点什么/).fill('下周的 Micro Unit 4 考试我想好好准备，帮我在考试前安排两个复习时段')
await page.keyboard.press('Enter')
try {
  await page.getByRole('button', { name: '加入日程' }).waitFor({ timeout: 120000 })
} catch (e) {
  await shot('31-assistant-fail')
  console.log(await page.locator('aside').last().innerText().catch(() => ''))
  throw e
}
await shot('31-assistant')
await page.getByRole('button', { name: '加入日程' }).click()
await page.waitForTimeout(1200)
await shot('32-planner-blocks')

console.log(errors.length ? `console errors:\n${errors.slice(0, 20).join('\n')}` : 'no console errors')
if (errors.length) process.exitCode = 1
await app.close()
fs.rmSync(profile, { recursive: true, force: true })
