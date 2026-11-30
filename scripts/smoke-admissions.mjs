// Admissions module end-to-end test (demo data + real AI). Build first:
//   npx electron-vite build --mode contest && node scripts/smoke-admissions.mjs [--ai]
import { _electron as electron } from 'playwright-core'
import electronPath from 'electron'
import fs from 'fs'
import os from 'os'
import path from 'path'

const out = path.resolve('scripts/out')
fs.mkdirSync(out, { recursive: true })
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-adm-'))
const withAi = process.argv.includes('--ai')
const app = await electron.launch({ executablePath: electronPath, args: ['.'], env: { ...process.env, SB_USER_DATA: profile } })
const page = await app.firstWindow()
// The UI follows the system language; the tests click Chinese labels, so pin it (CI Macs run in English).
await page.evaluate(() => localStorage.setItem('sb.locale', 'zh-CN'))
await page.reload()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
const t0 = Date.now()
const log = (s) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${s}`)
const shot = async (name) => {
  await page.waitForTimeout(500)
  await page.screenshot({ path: path.join(out, `${name}.png`) })
  log(`shot ${name}`)
}
const tab = (name) => page.getByRole('tab', { name: new RegExp(`^${name}`) }).click()

await page.getByText('体验演示数据').click()
await page.locator('#main-scroll').waitFor()
await page.keyboard.press('ControlOrMeta+6')
await page.waitForTimeout(withAi ? 6000 : 800)
await shot('60-adm-overview')
await tab('档案')
await shot('61-adm-profile')
await page.mouse.wheel(0, 900)
await shot('61b-adm-profile-scrolled')
await tab('选校')
await shot('62-adm-schools')
await page.locator('tbody tr').first().click()
await shot('63-adm-school-panel')
await page.keyboard.press('Escape')
await tab('规划')
await shot('64-adm-roadmap')
await tab('文书')
await shot('65-adm-essays')
await page.keyboard.press('ControlOrMeta+1')
await page.waitForTimeout(800)
await shot('66-today-with-roadmap-tasks')

if (withAi) {
  // AI school suggestions
  await page.keyboard.press('ControlOrMeta+6')
  await tab('选校')
  await page.getByRole('button', { name: 'AI 推荐选校' }).first().click()
  await page.getByRole('dialog').locator('input[type=checkbox]').first().waitFor({ timeout: 90000 })
  await shot('70-adm-recommend')
  await page.getByRole('button', { name: '取消' }).click()

  // Add a school → AI fill → panel → gap analysis
  await page.getByRole('button', { name: '添加学校' }).first().click()
  await page.getByPlaceholder('University of Michigan').fill('Northwestern University')
  await page.keyboard.press('Enter')
  await page.locator('tr', { hasText: 'Northwestern' }).locator('svg.lucide-waves, svg.lucide-check').waitFor({ timeout: 90000 })
  await page.locator('tr', { hasText: 'Northwestern' }).click()
  await page.getByRole('button', { name: '分析' }).click()
  await page.locator('#panel-root').getByText('优势', { exact: true }).waitFor({ timeout: 90000 })
  await shot('71-adm-gap')

  // Verify from pasted official text
  await page.getByRole('button', { name: '从官网粘贴核实' }).click()
  await page.locator('textarea').last().fill(
    'Northwestern University Undergraduate Admission. Application plans: Early Decision deadline November 1. Regular Decision deadline January 2. Northwestern is test-optional for students applying for fall entry. International students whose first language is not English should submit the TOEFL (minimum 100 recommended) or IELTS (7.0). Requirements: Common App essay and a Northwestern-specific supplement; one counselor recommendation and one teacher recommendation. Interviews are optional and offered by alumni.'
  )
  await page.getByRole('button', { name: '提取并核实' }).click()
  await page.getByText('已更新为官网核实数据').waitFor({ timeout: 60000 })
  await shot('72-adm-verified')
  await page.keyboard.press('Escape')

  // Re-plan the roadmap
  await tab('规划')
  await page.getByRole('button', { name: '重新规划' }).first().click()
  await page.getByRole('dialog').getByRole('button', { name: '重新规划' }).click()
  await page.getByText(/已生成 \d+ 个里程碑/).waitFor({ timeout: 120000 })
  await shot('73-adm-roadmap-ai')

  // Activity review + AP advice
  await tab('档案')
  await page.getByRole('button', { name: 'AI 活动诊断' }).click()
  await page.getByRole('dialog').getByText(/Overall|整体|总体/).first().waitFor({ timeout: 90000 })
  await shot('74-adm-activity-review')
  await page.getByRole('dialog').getByRole('button', { name: '关闭' }).first().click()

  // Essay ideas
  await tab('文书')
  await page.getByRole('button', { name: /换一组思路|AI 提供思路/ }).click()
  await page.waitForFunction(() => !document.querySelector('main button[disabled] svg.animate-spin'), null, { timeout: 90000 })
  await page.getByText('写作角度').first().waitFor({ timeout: 30000 })
  await page.waitForTimeout(1500)
  await shot('75-adm-essay-ideas')

  // Scholar AI with admissions tools
  await page.keyboard.press('ControlOrMeta+j')
  await page.getByPlaceholder(/问点什么/).fill('我的 GPA 和托福够申 CMU 吗？帮我把接下来三个月的升学准备加进路线图')
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: /加入路线图|加入日程|添加到待办/ }).first().waitFor({ timeout: 150000 })
  await shot('76-assistant-admissions')
}

// Dark mode overview
await page.evaluate(() => localStorage.setItem('sb.theme', 'dark'))
await page.reload()
await page.locator('#main-scroll').waitFor()
await page.keyboard.press('ControlOrMeta+6')
await page.waitForTimeout(1000)
await shot('67-adm-overview-dark')
await tab('选校')
await shot('68-adm-schools-dark')

console.log(errors.length ? `console errors:\n${errors.slice(0, 20).join('\n')}` : 'no console errors')
if (errors.length) process.exitCode = 1
await app.close()
fs.rmSync(profile, { recursive: true, force: true })
