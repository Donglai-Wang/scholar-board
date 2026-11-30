// Captures the real app, scene by scene, at 3× resolution for the promo video.
// The app's clock is frozen at Sunday 2026-11-29 23:47 so every screen matches the story.
// Usage (from the ScholarBoard folder, after `npx electron-vite build --mode contest`):
//   node promo/capture/capture.mjs [scene ...]     (no args = all scenes)
import { _electron as electron } from 'playwright-core'
import electronPath from 'electron'
import fs from 'fs'
import os from 'os'
import path from 'path'

const OUT = path.resolve('promo/video/public/app')
fs.mkdirSync(OUT, { recursive: true })
const W = 1440
const H = 900
const DPR = 3
const NOW = new Date(2026, 10, 29, 23, 47, 0)
const only = new Set(process.argv.slice(2))
const want = (s) => only.size === 0 || only.has(s)

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-cap-'))
const app = await electron.launch({ executablePath: electronPath, args: ['.'], env: { ...process.env, SB_USER_DATA: profile } })
const page = await app.firstWindow()
const t0 = Date.now()
const log = (s) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)}s] ${s}`)
page.on('pageerror', (e) => log(`pageerror: ${e}`))

await page.clock.setFixedTime(NOW)
await page.evaluate(() => {
  localStorage.setItem('sb.locale', 'zh-CN')
  localStorage.setItem('sb.theme', 'light')
})
await page.reload()
const cdp = await page.context().newCDPSession(page)
const metrics = (w = W, h = H) => cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: DPR, mobile: false })
await metrics()

// Mac layout (room for the traffic lights we draw), no scrollbars, no text caret.
const prep = () =>
  page.evaluate(() => {
    document.documentElement.dataset.platform = 'darwin'
    if (!document.getElementById('cap-css')) {
      const s = document.createElement('style')
      s.id = 'cap-css'
      s.textContent = '::-webkit-scrollbar{width:0!important;height:0!important} *{caret-color:transparent!important}'
      document.head.appendChild(s)
    }
  })
const shot = async (name, { wait = 600, clip } = {}) => {
  await prep()
  await page.mouse.move(W - 2, H - 2) // park the pointer so nothing shows a hover state
  await page.waitForTimeout(wait)
  // capture through CDP so the 3x device scale is kept (Playwright would capture at 1x)
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true, ...(clip ? { clip: { ...clip, scale: 1 } } : {}) })
  fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(data, 'base64'))
  log(`shot ${name}`)
}
const box = async (locator) => {
  const b = await locator.boundingBox()
  return b && { x: Math.round(b.x), y: Math.round(b.y), width: Math.round(b.width), height: Math.round(b.height) }
}
const boxes = {}
const go = async (key) => {
  await page.keyboard.press(`Control+${key}`)
  await page.waitForTimeout(700)
}
const setTheme = async (theme) => {
  await page.evaluate((t) => localStorage.setItem('sb.theme', t), theme)
  await page.reload()
  await metrics()
  await page.locator('#main-scroll').waitFor()
  await page.waitForTimeout(800)
}

// ---- demo data ----
await page.getByText('体验演示数据').click()
await page.locator('#main-scroll').waitFor()
await prep()

// ---- Today ----
if (want('today')) {
  await page.getByText('今日简报').waitFor()
  await page.waitForFunction(() => (document.querySelector('section.border-l-2 p')?.textContent ?? '').length > 20, null, { timeout: 90000 })
  await page.waitForTimeout(800)
  await shot('today')
  boxes.today = {
    stats: await box(page.locator('#main-scroll .border-y').first()),
    brief: await box(page.locator('section.border-l-2').first())
  }
}

// ---- Capture: notice → tasks ----
if (want('capture')) {
  await go(3)
  await shot('planner')
  await page.getByRole('button', { name: 'AI 识别通知' }).click()
  await page.locator('textarea').waitFor()
  await shot('capture-empty')
  await page.locator('textarea').fill('【AP Physics C】同学们，下周二交 Lab Report: Rotational Inertia（Canvas 提交）。下周四第 8 节 Unit 5 小测，带计算器。')
  await shot('capture-filled')
  boxes.captureDialog = await box(page.getByRole('dialog'))
  await page.getByRole('button', { name: '识别' }).click()
  await page.getByRole('button', { name: /添加 \d+ 项/ }).waitFor({ timeout: 60000 })
  await shot('capture-result')
  boxes.captureResult = await box(page.getByRole('dialog'))
  await page.getByRole('button', { name: /添加 \d+ 项/ }).click()
  await page.waitForTimeout(1000)
  await shot('planner-after')
}

// ---- Grades + target calculator ----
if (want('grades')) {
  await go(2)
  await shot('grades')
  await page.locator('tr', { hasText: 'Chinese History' }).first().click()
  await page.locator('#panel-root').getByText('目标计算').waitFor()
  await page.locator('#panel-root select').first().selectOption('A')
  await page.locator('#panel-root').getByText('目标计算').evaluate((el) => el.scrollIntoView({ block: 'start' }))
  await page.waitForTimeout(500)
  console.log('calculator:', (await page.locator('#panel-root').innerText()).split('已评分作业')[0].replace(/s+/g, ' ').slice(0, 300))
  await shot('grades-panel')
  boxes.gradesPanel = await box(page.locator('#panel-root > *').first())
  await page.keyboard.press('Escape')
}

// ---- Photo → note → mind map → quiz → mistakes ----
if (want('notes')) {
  await go(4)
  await page.getByRole('button', { name: '拍照转笔记' }).first().click()
  await page.locator('input[type=file]').setInputFiles(path.resolve('promo/video/public/notebook-photo.png'))
  await page.getByRole('button', { name: '开始识别' }).waitFor()
  await shot('photo-preview')
  await page.getByRole('button', { name: '开始识别' }).click()
  await page.getByText('已转成笔记').waitFor({ timeout: 180000 })
  await page.waitForTimeout(2500)
  await shot('note')
  const fig = page.locator('#main-scroll img').first()
  if (await fig.count()) {
    await fig.evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await page.waitForTimeout(800)
    await shot('note-figure')
  }
  await page.locator('#main-scroll').evaluate((el) => el.scrollTo({ top: 0 }))
  await page.getByRole('button', { name: '思维导图' }).click()
  await page.locator('.sb-mindmap svg g.markmap-node').first().waitFor({ timeout: 90000 })
  await page.waitForTimeout(1500)
  await shot('mindmap')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '生成练习' }).click()
  await page.getByRole('button', { name: '生成', exact: true }).click()
  await page.getByRole('button', { name: '提交' }).waitFor({ timeout: 120000 })
  await shot('quiz')
  // answer every question; make sure at least one is wrong for the mistake analysis
  let wrongShot = false
  for (let q = 0; q < 10; q++) {
    const options = page.locator('main button').filter({ hasText: /^[A-D]/ })
    if (!(await page.getByRole('button', { name: '提交' }).count())) break
    await options.nth(wrongShot ? 0 : q % 4).click()
    await page.getByRole('button', { name: '提交' }).click()
    await page.waitForTimeout(500)
    const wrong = (await page.locator('main svg.lucide-x').count()) > 0
    if (wrong && !wrongShot) {
      await shot('quiz-wrong')
      wrongShot = true
    }
    const next = page.getByRole('button', { name: /下一题|查看结果|完成/ })
    if (await next.count()) await next.first().click()
    else await page.keyboard.press('Enter')
    await page.waitForTimeout(600)
  }
  await page.waitForTimeout(1500)
  await shot('quiz-result')
  await go(5)
  await page.getByText('错题本').first().click()
  await page.waitForTimeout(4000)
  await shot('mistakes')
  await page.getByText('薄弱点').first().click()
  await shot('weak')
}

// ---- Scholar AI plans revision ----
if (want('agent')) {
  await go(3)
  await page.keyboard.press('Control+j')
  const input = page.getByPlaceholder(/问点什么/)
  await input.waitFor()
  await shot('agent-empty')
  const prompt = '下周的 Micro Unit 4 考试我想好好准备，帮我在考试前安排两个复习时段'
  boxes.agentInput = await box(input)
  // typing frames: only the input area changes, so capture just that region
  const chars = [...prompt]
  const steps = [2, 4, 6, 8, 10, 12, 15, 18, 21, 24, 27, 30, 33, chars.length]
  for (const n of steps) {
    await input.fill(chars.slice(0, n).join(''))
    const b = await box(input)
    await shot(`agent-type-${String(n).padStart(2, '0')}`, { wait: 150, clip: { x: b.x - 12, y: b.y - 12, width: b.width + 24, height: b.height + 24 } })
  }
  boxes.agentTypeClip = (({ x, y, width, height }) => ({ x: x - 12, y: y - 12, width: width + 24, height: height + 24 }))(await box(input))
  await shot('agent-typed')
  await page.keyboard.press('Enter')
  try {
    await page.getByRole('button', { name: '加入日程' }).waitFor({ timeout: 150000 })
  } catch (e) {
    await shot('agent-debug')
    console.log(await page.locator('aside').last().innerText().catch(() => ''))
    throw e
  }
  await page.waitForTimeout(1200)
  await shot('agent-answer')
  boxes.agentCard = await box(page.getByRole('button', { name: '加入日程' }))
  await page.getByRole('button', { name: '加入日程' }).click()
  await page.waitForTimeout(1500)
  await shot('agent-added')
  await page.keyboard.press('Control+j')
  await page.waitForTimeout(800)
  await page.locator('#main-scroll .border-dashed').last().evaluate((el) => el.scrollIntoView({ block: 'center' })).catch(() => undefined)
  await page.waitForTimeout(500)
  await shot('planner-blocks')
  boxes.blocks = await Promise.all((await page.locator('#main-scroll .border-dashed').all()).map((l) => box(l)))
  console.log('blocks', JSON.stringify(boxes.blocks))
}

// ---- Admissions ----
if (want('admissions')) {
  await go(6)
  await shot('adm-overview')
  await page.getByRole('tab', { name: /选校/ }).or(page.getByText('选校', { exact: true })).first().click()
  await shot('adm-schools')
  await page.locator('tr', { hasText: 'Carnegie Mellon' }).first().click()
  await page.locator('#panel-root').getByText('录取率').first().waitFor()
  await shot('adm-school')
  await page.keyboard.press('Escape')
  await page.getByText(/^规划/).first().click()
  await shot('adm-roadmap')
  await page.locator('#main-scroll').evaluate((el) => el.scrollTo({ top: 640 }))
  await shot('adm-roadmap-2')
  await page.locator('#main-scroll').evaluate((el) => el.scrollTo({ top: 0 }))
}

// ---- Dark mode set for the montage ----
if (want('dark')) {
  await setTheme('dark')
  await go(1)
  await shot('dark-today')
  await go(2)
  await shot('dark-grades')
  await go(3)
  await shot('dark-planner')
  await go(4)
  await shot('dark-notes')
  await go(5)
  await shot('dark-practice')
  await go(6)
  await shot('dark-admissions')
  await setTheme('light')
}

fs.writeFileSync(path.join(OUT, 'boxes.json'), JSON.stringify({ viewport: { W, H, DPR }, ...boxes }, null, 2))
await app.close()
fs.rmSync(profile, { recursive: true, force: true })
log('done')
