import { app, BrowserWindow, ipcMain, Menu, nativeTheme, net, protocol, shell, type MenuItemConstructorOptions } from 'electron'
import { execFile } from 'child_process'
import { promisify } from 'util'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { pathToFileURL } from 'url'
import { randomUUID } from 'crypto'
import type { ChatRequest, SecretsPatch, VisionRequest } from '@shared/types'
import * as ai from './ai'
import * as canvas from './canvas'
import * as secrets from './secrets'
import icon from '../../resources/icon.png?asset'

// Images inside notes are stored on disk and served as sb-asset://img/<file>.
protocol.registerSchemesAsPrivileged([
  { scheme: 'sb-asset', privileges: { standard: true, secure: true, supportFetchAPI: true } }
])

// Smoke tests run against a throwaway profile.
if (process.env.SB_USER_DATA) app.setPath('userData', process.env.SB_USER_DATA)

const assetsDir = (): string => join(app.getPath('userData'), 'assets')

const BG = { light: '#FBFAF8', dark: '#1F1E1C' }
const SYMBOL = { light: '#6E6B65', dark: '#A6A39C' }

const isMac = process.platform === 'darwin'
const execFileAsync = promisify(execFile)
const TITLEBAR_HEIGHT = 40

let win: BrowserWindow | null = null
let menuLocale = 'zh-CN'

function createWindow(): void {
  const dark = nativeTheme.shouldUseDarkColors
  win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 640,
    show: false,
    title: 'Scholar Board',
    backgroundColor: dark ? BG.dark : BG.light,
    titleBarStyle: 'hidden',
    // macOS keeps its traffic lights (top-left, centred in the 40px top bar);
    // Windows draws min/max/close as an overlay on the right.
    ...(isMac
      ? { trafficLightPosition: { x: 14, y: 13 } }
      : {
          titleBarOverlay: {
            color: dark ? BG.dark : BG.light,
            symbolColor: dark ? SYMBOL.dark : SYMBOL.light,
            height: TITLEBAR_HEIGHT
          }
        }),
    autoHideMenuBar: true,
    icon,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      spellcheck: false
    }
  })

  win.on('ready-to-show', () => win?.show())
  win.on('closed', () => {
    win = null
  })
  // The renderer drops the traffic-light padding while the window is full screen.
  win.on('enter-full-screen', () => win?.webContents.send('app:fullscreen', true))
  win.on('leave-full-screen', () => win?.webContents.send('app:fullscreen', false))
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  // Keep navigation inside the app; external links open in the browser.
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('http://localhost') && !url.startsWith('file:')) {
      e.preventDefault()
      if (/^https?:/.test(url)) shell.openExternal(url)
    }
  })
  win.webContents.on('before-input-event', (_e, input) => {
    if (input.type === 'keyDown' && input.key === 'F12' && !app.isPackaged) win?.webContents.toggleDevTools()
  })

  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function registerIpc(): void {
  ipcMain.handle('app:info', () => ({
    version: app.getVersion(),
    contestBuild: secrets.isContestBuild,
    locale: app.getLocale()
  }))
  ipcMain.on('app:titlebar', (_e, c: { color: string; symbol: string; theme?: 'light' | 'dark' | 'system' }) => {
    // setTitleBarOverlay exists only on Windows and Linux.
    if (!isMac) win?.setTitleBarOverlay({ color: c.color, symbolColor: c.symbol, height: TITLEBAR_HEIGHT })
    // On macOS the traffic lights, menus and dialogs follow nativeTheme, so match the app's theme choice.
    if (isMac && c.theme) nativeTheme.themeSource = c.theme
    win?.setBackgroundColor(c.color)
  })
  ipcMain.on('app:locale', (_e, locale: string) => {
    menuLocale = locale
    if (isMac) buildMacMenu()
  })
  // HEIC photos (the iPhone default) can't be decoded by Chromium or by nativeImage. On macOS the
  // built-in `sips` tool converts them to JPEG (keeping the EXIF orientation). Returns null when unsupported.
  ipcMain.handle('image:to-jpeg', async (_e, data: Uint8Array, ext: string) => {
    if (!isMac) return null
    const id = randomUUID()
    const src = join(tmpdir(), `sb-${id}.${ext.replace(/[^a-z0-9]/gi, '') || 'heic'}`)
    const dst = join(tmpdir(), `sb-${id}.jpg`)
    try {
      writeFileSync(src, Buffer.from(data))
      await execFileAsync('/usr/bin/sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '92', src, '--out', dst], { timeout: 30000 })
      return new Uint8Array(readFileSync(dst))
    } catch {
      return null
    } finally {
      rmSync(src, { force: true })
      rmSync(dst, { force: true })
    }
  })
  ipcMain.on('app:open-external', (_e, url: string) => {
    if (/^https?:/.test(url)) shell.openExternal(url)
  })

  ipcMain.handle('secrets:status', () => secrets.status())
  ipcMain.handle('secrets:set', (_e, patch: SecretsPatch) => secrets.update(patch))

  ipcMain.handle('canvas:test', (_e, url: string, token: string) => canvas.test(url, token))
  ipcMain.handle('canvas:sync', () => canvas.sync())

  ipcMain.handle('ai:chat', (_e, req: ChatRequest) => ai.chat(req))
  ipcMain.handle('ai:stream', (e, id: string, req: ChatRequest) =>
    ai.stream(id, req, (d) => e.sender.send('ai:delta', id, d))
  )
  ipcMain.handle('ai:vision', (e, id: string, req: VisionRequest) =>
    ai.vision(id, req, (d) => e.sender.send('ai:delta', id, d))
  )
  ipcMain.handle('ai:ocr', (_e, file: string) => ai.ocr(file))
  ipcMain.on('ai:cancel', (_e, id: string) => ai.cancel(id))

  ipcMain.handle('assets:save', (_e, data: Uint8Array, ext: string) => {
    mkdirSync(assetsDir(), { recursive: true })
    const name = `${randomUUID()}.${ext.replace(/[^a-z0-9]/gi, '') || 'bin'}`
    writeFileSync(join(assetsDir(), name), Buffer.from(data))
    return `sb-asset://img/${name}`
  })
}

/** macOS shows a menu bar for every app; it also carries the standard Cmd+C / Cmd+V / Cmd+Q shortcuts. */
function buildMacMenu(): void {
  const zh = menuLocale.startsWith('zh')
  const L = (cn: string, en: string): string => (zh ? cn : en)
  const command = (cmd: string) => (): void => {
    if (!win) createWindow()
    win?.webContents.send('app:command', cmd)
  }
  const template: MenuItemConstructorOptions[] = [
    {
      label: app.name,
      submenu: [
        { role: 'about', label: L('关于 Scholar Board', 'About Scholar Board') },
        { type: 'separator' },
        { label: L('设置…', 'Settings…'), accelerator: 'Cmd+,', click: command('settings') },
        { type: 'separator' },
        { role: 'services', label: L('服务', 'Services') },
        { type: 'separator' },
        { role: 'hide', label: L('隐藏 Scholar Board', 'Hide Scholar Board') },
        { role: 'hideOthers', label: L('隐藏其他', 'Hide Others') },
        { role: 'unhide', label: L('全部显示', 'Show All') },
        { type: 'separator' },
        { role: 'quit', label: L('退出 Scholar Board', 'Quit Scholar Board') }
      ]
    },
    {
      label: L('编辑', 'Edit'),
      submenu: [
        { role: 'undo', label: L('撤销', 'Undo') },
        { role: 'redo', label: L('重做', 'Redo') },
        { type: 'separator' },
        { role: 'cut', label: L('剪切', 'Cut') },
        { role: 'copy', label: L('拷贝', 'Copy') },
        { role: 'paste', label: L('粘贴', 'Paste') },
        { role: 'pasteAndMatchStyle', label: L('粘贴并匹配样式', 'Paste and Match Style') },
        { role: 'selectAll', label: L('全选', 'Select All') }
      ]
    },
    {
      label: L('显示', 'View'),
      submenu: [
        ...(app.isPackaged
          ? []
          : ([{ role: 'reload' }, { role: 'toggleDevTools' }, { type: 'separator' }] as MenuItemConstructorOptions[])),
        { role: 'resetZoom', label: L('实际大小', 'Actual Size') },
        { role: 'zoomIn', label: L('放大', 'Zoom In') },
        { role: 'zoomOut', label: L('缩小', 'Zoom Out') },
        { type: 'separator' },
        { role: 'togglefullscreen', label: L('进入全屏幕', 'Enter Full Screen') }
      ]
    },
    {
      role: 'window',
      label: L('窗口', 'Window'),
      submenu: [
        { role: 'minimize', label: L('最小化', 'Minimize') },
        { role: 'zoom', label: L('缩放', 'Zoom') },
        { role: 'close', label: L('关闭窗口', 'Close Window') },
        { type: 'separator' },
        { role: 'front', label: L('前置全部窗口', 'Bring All to Front') }
      ]
    }
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

app.whenReady().then(() => {
  if (process.platform === 'win32') app.setAppUserModelId('cn.qiule.scholarboard')
  if (isMac) {
    menuLocale = app.getPreferredSystemLanguages()[0] ?? app.getLocale()
    buildMacMenu()
    app.setAboutPanelOptions({ applicationName: 'Scholar Board', applicationVersion: app.getVersion(), copyright: '© 2026 汪东来 (Donglai Wang)' })
    if (!app.isPackaged) app.dock?.setIcon(icon)
  }

  protocol.handle('sb-asset', (req) => {
    const name = decodeURIComponent(new URL(req.url).pathname).replace(/^\/+/, '')
    if (!/^[\w-]+\.\w+$/.test(name)) return new Response('bad request', { status: 400 })
    return net.fetch(pathToFileURL(join(assetsDir(), name)).toString())
  })

  registerIpc()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
