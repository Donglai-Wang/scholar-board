// Launches the packaged app with a fresh profile and checks the build works end to end.
//   Windows: dist/win-unpacked/ScholarBoard.exe
//   macOS:   dist/mac-universal/Scholar Board.app (or set SB_APP to the executable path)
// Pass --no-ai for builds without embedded keys (skips the AI brief check).
import { _electron as electron } from 'playwright-core'
import fs from 'fs'
import os from 'os'
import path from 'path'

const exe = process.env.SB_APP
  ? path.resolve(process.env.SB_APP)
  : process.platform === 'darwin'
    ? path.resolve('dist/mac-universal/Scholar Board.app/Contents/MacOS/Scholar Board')
    : path.resolve('dist/win-unpacked/ScholarBoard.exe')
const withAi = !process.argv.includes('--no-ai')
const out = path.resolve('scripts/out')
fs.mkdirSync(out, { recursive: true })

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-pkg-'))
const app = await electron.launch({ executablePath: exe, env: { ...process.env, SB_USER_DATA: profile } })
const page = await app.firstWindow()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
await page.evaluate(() => localStorage.setItem('sb.locale', 'zh-CN'))
await page.reload()

// Which binary is actually running: a universal build must run natively (no Rosetta) on Apple Silicon.
const env = await app.evaluate(({ app }) => ({
  platform: process.platform,
  arch: process.arch,
  rosetta: app.runningUnderARM64Translation,
  electron: process.versions.electron,
  version: app.getVersion(),
  os: process.getSystemVersion()
}))
console.log('runtime:', JSON.stringify(env))
if (env.rosetta) errors.push('running under Rosetta translation instead of natively')

await page.getByText(/体验演示数据|Try with demo data/).click()
await page.locator('#main-scroll').waitFor()
if (withAi) {
  await page.waitForFunction(() => (document.querySelector('section.border-l-2 p')?.textContent ?? '').length > 20, null, { timeout: 40000 })
  const brief = await page.locator('section.border-l-2 p').first().innerText()
  console.log('brief:', brief.slice(0, 120))
}
await page.keyboard.press('ControlOrMeta+,')
await page.waitForTimeout(800)
const settings = await page.locator('#main-scroll').innerText()
console.log('contest build tag:', settings.includes('赛事版'), '| keys built in:', (settings.match(/已内置/g) || []).length)
await page.screenshot({ path: path.join(out, `50-packaged-settings-${env.platform}-${env.arch}.png`) })
console.log(errors.length ? errors.join('\n') : 'no page errors')
if (errors.length) process.exitCode = 1
await app.close()
fs.rmSync(profile, { recursive: true, force: true })
