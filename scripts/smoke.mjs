// End-to-end smoke test: launches the built app with a fresh profile, loads demo data,
// visits every page in light and dark mode and saves screenshots to scripts/out.
// Usage: npm run build && npm run smoke  (add --ai to also exercise AI features)
import { _electron as electron } from 'playwright-core'
import electronPath from 'electron'
import fs from 'fs'
import os from 'os'
import path from 'path'

const out = path.resolve('scripts/out')
fs.mkdirSync(out, { recursive: true })
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-smoke-'))
const withAi = process.argv.includes('--ai')

const app = await electron.launch({
  executablePath: electronPath,
  args: ['.'],
  env: { ...process.env, SB_USER_DATA: profile }
})
const page = await app.firstWindow()
// The UI follows the system language; the tests click Chinese labels, so pin it (CI Macs run in English).
await page.evaluate(() => localStorage.setItem('sb.locale', 'zh-CN'))
await page.reload()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
await page.setViewportSize({ width: 1360, height: 860 }).catch(() => {})
await page.waitForLoadState('domcontentloaded')

const shot = async (name) => {
  await page.waitForTimeout(500)
  await page.screenshot({ path: path.join(out, `${name}.png`) })
  console.log('shot', name)
}

await page.getByText(/体验演示数据|Try with demo data/).waitFor({ timeout: 15000 })
await shot('00-onboarding')
await page.getByText(/体验演示数据|Try with demo data/).click()
await page.locator('#main-scroll').waitFor({ timeout: 15000 })
await page.waitForTimeout(1500)
await shot('01-today')

const go = async (n, name) => {
  await page.keyboard.press(`ControlOrMeta+${n}`)
  await page.waitForTimeout(700)
  await shot(name)
}
await go(2, '02-grades')
console.log('cell colors', await page.evaluate(() => [...document.querySelectorAll('tbody tr:first-child td')].map((td) => td.textContent.trim().slice(0, 12) + '=' + getComputedStyle(td.querySelector('span,button') ?? td).color).join(' | ')))
await page.getByRole('tab', { name: /Q2/ }).click()
await shot('02b-grades-q2')
await page.locator('tbody tr').first().click()
await shot('02c-course-panel')
await page.keyboard.press('Escape')
await go(3, '03-planner')
await go(4, '04-notes')
await page.locator('aside button').filter({ hasText: /完全竞争|Perfect/ }).first().click()
await page.waitForTimeout(1500)
await shot('04b-note')
await page.getByRole('tab', { name: /思维导图|Mind map/ }).click().catch(() => {})
await page.waitForTimeout(1200)
await shot('04c-mindmap')
await go(5, '05-practice')
await page.getByRole('tab', { name: /错题本|Mistakes/ }).click()
await shot('05b-mistakes')
await page.keyboard.press('ControlOrMeta+k')
await shot('06-palette')
await page.keyboard.press('Escape')

if (withAi) {
  await page.keyboard.press('ControlOrMeta+1')
  await page.waitForTimeout(6000)
  await shot('07-today-brief')
  await page.keyboard.press('ControlOrMeta+j')
  await page.getByPlaceholder(/问点什么|Ask anything/).fill('帮我准备下周的 Micro Unit 4 考试，安排两个复习时段')
  await page.keyboard.press('Enter')
  await page.getByText(/建议安排|suggested study/i).waitFor({ timeout: 90000 }).catch(() => {})
  await shot('08-assistant')
}

// Dark mode
await page.evaluate(() => {
  localStorage.setItem('sb.theme', 'dark')
})
await page.reload()
await page.locator('#main-scroll').waitFor()
await page.waitForTimeout(1200)
await shot('10-today-dark')
await go(2, '11-grades-dark')
await go(3, '12-planner-dark')
await go(4, '13-notes-dark')

console.log(errors.length ? `console errors:\n${errors.slice(0, 20).join('\n')}` : 'no console errors')
if (errors.length) process.exitCode = 1
await app.close()
fs.rmSync(profile, { recursive: true, force: true })
