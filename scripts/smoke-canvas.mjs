// Real Canvas connection test (screenshots contain real grades — they stay in scripts/out, which is gitignored).
//   CANVAS_TOKEN=... node scripts/smoke-canvas.mjs
import { _electron as electron } from 'playwright-core'
import electronPath from 'electron'
import fs from 'fs'
import os from 'os'
import path from 'path'

const token = process.env.CANVAS_TOKEN
if (!token) throw new Error('CANVAS_TOKEN is required')
const out = path.resolve('scripts/out')
fs.mkdirSync(out, { recursive: true })
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-canvas-'))
const app = await electron.launch({ executablePath: electronPath, args: ['.'], env: { ...process.env, SB_USER_DATA: profile } })
const page = await app.firstWindow()
// The UI follows the system language; the tests click Chinese labels, so pin it (CI Macs run in English).
await page.evaluate(() => localStorage.setItem('sb.locale', 'zh-CN'))
await page.reload()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
const shot = async (name) => {
  await page.waitForTimeout(600)
  await page.screenshot({ path: path.join(out, `${name}.png`) })
  console.log('shot', name)
}

await page.getByText('连接 Canvas').first().click()
await page.getByPlaceholder('访问令牌（Access Token）').fill(token)
await shot('40-canvas-form')
await page.getByRole('button', { name: '连接 Canvas' }).click()
await page.locator('#main-scroll').waitFor({ timeout: 120000 })
await page.waitForTimeout(1500)
await shot('41-canvas-today')
await page.keyboard.press('ControlOrMeta+2')
await shot('42-canvas-grades-year')
await page.getByRole('tab', { name: 'Q1' }).click()
await shot('43-canvas-grades-q1')
await page.getByRole('tab', { name: 'Q2' }).click()
await shot('44-canvas-grades-q2')
await page.keyboard.press('ControlOrMeta+3')
await shot('45-canvas-planner')
const summary = await page.evaluate(async () => {
  const open = indexedDB.open('scholar-board')
  const db = await new Promise((r) => (open.onsuccess = () => r(open.result)))
  const all = (store) => new Promise((r) => { const q = db.transaction(store).objectStore(store).getAll(); q.onsuccess = () => r(q.result) })
  const courses = await all('courses')
  const tasks = await all('tasks')
  const assignments = await all('assignments')
  return {
    courses: courses.length,
    hidden: courses.filter((c) => c.hidden).map((c) => c.name),
    noSlotsThisQuarter: courses.filter((c) => c.year === '2026-2027' && c.quarter === 2 && !c.slots.length).map((c) => c.name),
    tasks: tasks.length,
    assignments: assignments.length,
    placeholders: assignments.filter((a) => a.isPlaceholder).length
  }
})
console.log(JSON.stringify(summary, null, 1))
console.log(errors.length ? `console errors:\n${errors.slice(0, 20).join('\n')}` : 'no console errors')
await app.close()
fs.rmSync(profile, { recursive: true, force: true })
