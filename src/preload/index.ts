import { contextBridge, ipcRenderer } from 'electron'
import type { ScholarApi } from '@shared/types'

const api: ScholarApi = {
  app: {
    info: () => ipcRenderer.invoke('app:info'),
    platform: process.platform,
    setTitleBarTheme: (c) => ipcRenderer.send('app:titlebar', c),
    setLocale: (locale) => ipcRenderer.send('app:locale', locale),
    openExternal: (url) => ipcRenderer.send('app:open-external', url),
    onCommand: (cb) => {
      const listener = (_e: Electron.IpcRendererEvent, cmd: string): void => cb(cmd)
      ipcRenderer.on('app:command', listener)
      return () => ipcRenderer.removeListener('app:command', listener)
    },
    onFullscreen: (cb) => {
      const listener = (_e: Electron.IpcRendererEvent, full: boolean): void => cb(full)
      ipcRenderer.on('app:fullscreen', listener)
      return () => ipcRenderer.removeListener('app:fullscreen', listener)
    }
  },
  image: {
    toJpeg: (data, ext) => ipcRenderer.invoke('image:to-jpeg', data, ext)
  },
  secrets: {
    status: () => ipcRenderer.invoke('secrets:status'),
    set: (patch) => ipcRenderer.invoke('secrets:set', patch)
  },
  canvas: {
    test: (url, token) => ipcRenderer.invoke('canvas:test', url, token),
    sync: () => ipcRenderer.invoke('canvas:sync')
  },
  ai: {
    chat: (req) => ipcRenderer.invoke('ai:chat', req),
    stream: (id, req) => ipcRenderer.invoke('ai:stream', id, req),
    vision: (id, req) => ipcRenderer.invoke('ai:vision', id, req),
    ocr: (file) => ipcRenderer.invoke('ai:ocr', file),
    cancel: (id) => ipcRenderer.send('ai:cancel', id),
    onDelta: (cb) => {
      const listener = (_e: Electron.IpcRendererEvent, id: string, delta: string): void => cb(id, delta)
      ipcRenderer.on('ai:delta', listener)
      return () => ipcRenderer.removeListener('ai:delta', listener)
    }
  },
  assets: {
    save: (data, ext) => ipcRenderer.invoke('assets:save', data, ext)
  }
}

contextBridge.exposeInMainWorld('api', api)
