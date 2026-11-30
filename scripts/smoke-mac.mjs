// macOS-specific checks. Run on a Mac after `npx electron-vite build`:
//   node scripts/smoke-mac.mjs            (dev build via node_modules/electron)
//   SB_APP=".../Scholar Board.app/Contents/MacOS/Scholar Board" node scripts/smoke-mac.mjs   (packaged app)
// Exits non-zero if any check fails.
import { _electron as electron } from 'playwright-core'
import electronPath from 'electron'
import { execFileSync } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'

if (process.platform !== 'darwin') {
  console.log('smoke-mac: not macOS, skipped')
  process.exit(0)
}

const out = path.resolve('scripts/out')
fs.mkdirSync(out, { recursive: true })
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-mac-'))
const launch = process.env.SB_APP
  ? { executablePath: path.resolve(process.env.SB_APP) }
  : { executablePath: electronPath, args: ['.'] }
const app = await electron.launch({ ...launch, env: { ...process.env, SB_USER_DATA: profile } })
let page = await app.firstWindow()
const errors = []
const watch = (p) => {
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
}
watch(page)
await page.evaluate(() => localStorage.setItem('sb.locale', 'zh-CN'))
await page.reload()

const results = []
const check = async (name, fn) => {
  try {
    const detail = await fn()
    results.push({ name, ok: true, detail })
    console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`)
  } catch (e) {
    results.push({ name, ok: false, detail: String(e?.message ?? e) })
    console.log(`FAIL ${name} — ${String(e?.message ?? e).split('\n')[0]}`)
  }
}
const expect = (cond, msg) => {
  if (!cond) throw new Error(msg)
}
const shot = (name) => page.screenshot({ path: path.join(out, `${name}.png`) })

const runtime = await app.evaluate(({ app }) => ({
  arch: process.arch,
  rosetta: app.runningUnderARM64Translation,
  os: process.getSystemVersion(),
  electron: process.versions.electron
}))
console.log('runtime:', JSON.stringify(runtime))

await check('runs natively (no Rosetta)', async () => {
  expect(!runtime.rosetta, 'running under Rosetta')
  return `${runtime.arch} · macOS ${runtime.os}`
})

await page.getByText('体验演示数据').click()
await page.locator('#main-scroll').waitFor()
await page.waitForTimeout(1500)
await shot('80-mac-today')

// Page screenshots don't include the native traffic lights; capture the real window from the OS too.
const nativeShot = async (name) => {
  try {
    const id = await app.evaluate(({ BrowserWindow }) => {
      const w = BrowserWindow.getAllWindows()[0]
      w.moveTop()
      w.focus()
      return w.getMediaSourceId().split(':')[1]
    })
    await page.waitForTimeout(600)
    execFileSync('screencapture', ['-x', '-o', `-l${id}`, path.join(out, `${name}.png`)], { timeout: 15000 })
    console.log(`native screenshot ${name}.png (window ${id})`)
  } catch (e) {
    console.log(`native screenshot unavailable: ${String(e?.message ?? e).split('\n')[0]}`)
  }
}
await nativeShot('83-mac-window-light')

await check('platform flag on <html>', async () => {
  const p = await page.evaluate(() => document.documentElement.dataset.platform)
  expect(p === 'darwin', `data-platform=${p}`)
})

await check('sidebar leaves room for traffic lights', async () => {
  const pl = await page.locator('aside > div').first().evaluate((el) => getComputedStyle(el).paddingLeft)
  expect(pl === '80px', `padding-left=${pl}`)
  return pl
})

await check('no Windows control padding on the right of the top bar', async () => {
  const pr = await page.locator('#main-scroll').evaluate((el) => {
    const bar = el.parentElement?.parentElement?.previousElementSibling
    return bar ? getComputedStyle(bar).paddingRight : 'missing'
  })
  expect(pr === '12px', `padding-right=${pr}`)
  return pr
})

await check('collapsed sidebar: top bar leaves room for traffic lights', async () => {
  await page.keyboard.press('Meta+\\')
  await page.waitForTimeout(400)
  const pl = await page.locator('#main-scroll').evaluate((el) => {
    const bar = el.parentElement?.parentElement?.previousElementSibling
    return bar ? getComputedStyle(bar).paddingLeft : 'missing'
  })
  await nativeShot('85-mac-window-collapsed')
  await page.keyboard.press('Meta+\\')
  await page.waitForTimeout(400)
  expect(pl === '84px', `padding-left=${pl}`)
  return pl
})

await check('native menu with Edit commands', async () => {
  const menu = await app.evaluate(({ Menu }) =>
    Menu.getApplicationMenu()?.items.map((i) => ({ label: i.label, roles: i.submenu?.items.map((s) => s.role).filter(Boolean) ?? [] }))
  )
  expect(menu?.length >= 4, 'menu missing')
  const roles = menu.flatMap((m) => m.roles.map((r) => r.toLowerCase()))
  for (const r of ['copy', 'paste', 'cut', 'selectall', 'undo', 'quit', 'close', 'minimize']) expect(roles.includes(r), `missing role ${r}`)
  return menu.map((m) => m.label).join(' / ')
})

await check('menu follows app language', async () => {
  await page.evaluate(() => localStorage.setItem('sb.locale', 'en'))
  await page.reload()
  await page.locator('#main-scroll').waitFor()
  await page.waitForTimeout(500)
  const en = await app.evaluate(({ Menu }) => Menu.getApplicationMenu()?.items.map((i) => i.label))
  await page.evaluate(() => localStorage.setItem('sb.locale', 'zh-CN'))
  await page.reload()
  await page.locator('#main-scroll').waitFor()
  await page.waitForTimeout(500)
  const zh = await app.evaluate(({ Menu }) => Menu.getApplicationMenu()?.items.map((i) => i.label))
  expect(en.includes('Edit') && zh.includes('编辑'), `en=${en} zh=${zh}`)
})

await check('⌘K opens the command palette', async () => {
  await page.keyboard.press('Meta+k')
  await page.locator('[cmdk-input]').waitFor({ timeout: 3000 })
  await page.keyboard.press('Escape')
  await page.locator('[cmdk-input]').waitFor({ state: 'detached', timeout: 3000 })
})

await check('Ctrl+K stays a text-editing key (does not open the palette)', async () => {
  await page.keyboard.press('Control+k')
  await page.waitForTimeout(400)
  expect((await page.locator('[cmdk-input]').count()) === 0, 'palette opened on Ctrl+K')
})

await check('⌘1–6 switch pages', async () => {
  await page.keyboard.press('Meta+2')
  await page.getByRole('heading', { name: '成绩' }).waitFor({ timeout: 3000 })
  await page.keyboard.press('Meta+1')
  await page.waitForTimeout(400)
})

await check('⌘[ goes back', async () => {
  await page.keyboard.press('Meta+3')
  await page.waitForTimeout(300)
  await page.keyboard.press('Meta+[')
  await page.waitForTimeout(400)
  const crumb = await page.locator('#main-scroll').evaluate((el) => el.parentElement?.parentElement?.previousElementSibling?.textContent ?? '')
  expect(crumb.includes('今日'), `top bar shows "${crumb}"`)
})

await check('shortcut hints use ⌘', async () => {
  await page.getByText('搜索').first().hover()
  await page.waitForTimeout(300)
  const txt = await page.locator('aside').first().innerText()
  expect(txt.includes('⌘K'), 'no ⌘K hint')
  expect(!txt.includes('Ctrl'), 'Ctrl still shown')
})

await check('Settings from the native menu', async () => {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.send('app:command', 'settings'))
  await page.getByRole('heading', { name: '设置' }).waitFor({ timeout: 3000 })
})

await check('dark theme syncs native appearance', async () => {
  await page.evaluate(() => localStorage.setItem('sb.theme', 'dark'))
  await page.reload()
  await page.locator('#main-scroll').waitFor()
  await page.waitForTimeout(500)
  const src = await app.evaluate(({ nativeTheme }) => nativeTheme.themeSource)
  await shot('81-mac-dark')
  await nativeShot('84-mac-window-dark')
  await page.evaluate(() => localStorage.setItem('sb.theme', 'system'))
  await page.reload()
  await page.locator('#main-scroll').waitFor()
  expect(src === 'dark', `themeSource=${src}`)
})

await check('full screen hides the traffic-light padding', async () => {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setFullScreen(true))
  await page.waitForFunction(() => 'fullscreen' in document.documentElement.dataset, null, { timeout: 8000 })
  const pl = await page.locator('aside > div').first().evaluate((el) => getComputedStyle(el).paddingLeft)
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setFullScreen(false))
  await page.waitForFunction(() => !('fullscreen' in document.documentElement.dataset), null, { timeout: 8000 })
  expect(pl === '10px', `padding-left in full screen=${pl}`)
})

await check('HEIC photo is converted and decoded', async () => {
  const png = path.join(out, 'fixture-heic-src.png')
  const heic = path.join(out, 'fixture.heic')
  await page.screenshot({ path: png })
  try {
    execFileSync('sips', ['-s', 'format', 'heic', png, '--out', heic], { stdio: 'ignore' })
  } catch {
    // Writing HEIC needs a hardware HEVC encoder, which some virtual Macs lack. Decoding is what the app needs.
    return 'skipped: this Mac cannot encode a HEIC test file'
  }
  const bytes = [...fs.readFileSync(heic)]
  const r = await page.evaluate(async (arr) => {
    const jpeg = await window.api.image.toJpeg(new Uint8Array(arr), 'heic')
    if (!jpeg) return null
    const bmp = await createImageBitmap(new Blob([new Uint8Array(jpeg)], { type: 'image/jpeg' }))
    return { w: bmp.width, h: bmp.height, kb: Math.round(jpeg.length / 1024) }
  }, bytes)
  expect(r && r.w > 100 && r.h > 100, 'conversion failed')
  return `${r.w}×${r.h}, ${r.kb} KB JPEG`
})

await check('secrets are encrypted with the macOS Keychain', async () => {
  const run = (async () => {
    await page.evaluate(() => window.api.secrets.set({ canvasToken: 'smoke-test-token' }))
    const cfg = JSON.parse(fs.readFileSync(path.join(profile, 'config.json'), 'utf8'))
    const st = await page.evaluate(() => window.api.secrets.status())
    await page.evaluate(() => window.api.secrets.set({ canvasToken: null }))
    return { enc: String(cfg.canvasToken).startsWith('enc:'), has: st.hasCanvasToken }
  })()
  const r = await Promise.race([run, new Promise((_, rej) => setTimeout(() => rej(new Error('timed out (Keychain prompt?)')), 20000))])
  expect(r.has, 'token not stored')
  expect(r.enc, 'stored without encryption')
})

await check('closing the window keeps the app running; Dock click reopens it', async () => {
  const winsBefore = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close())
  await new Promise((r) => setTimeout(r, 800))
  const alive = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)
  const next = app.waitForEvent('window', { timeout: 15000 })
  await app.evaluate(({ app }) => app.emit('activate'))
  page = await next
  watch(page)
  await page.locator('#main-scroll').waitFor({ timeout: 15000 })
  // IPC still reaches the new window (title-bar theme sync uses the current window).
  await page.evaluate(() => window.api.app.setTitleBarTheme({ color: '#FBFAF8', symbol: '#6E6B65', theme: 'system' }))
  expect(winsBefore === 1 && alive === 0, `windows before=${winsBefore} after close=${alive}`)
})

await shot('82-mac-reopened')
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} macOS checks passed`)
console.log(errors.length ? `console errors:\n${errors.slice(0, 20).join('\n')}` : 'no console errors')
fs.writeFileSync(path.join(out, `mac-checks-${runtime.arch}.json`), JSON.stringify({ runtime, results, errors }, null, 2))
await app.close()
fs.rmSync(profile, { recursive: true, force: true })
if (failed.length || errors.length) process.exitCode = 1
