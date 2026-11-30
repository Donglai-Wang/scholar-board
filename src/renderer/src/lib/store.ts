import { create } from 'zustand'

export type Page = 'today' | 'grades' | 'planner' | 'notes' | 'practice' | 'admissions' | 'settings' | 'course'

export interface Route {
  page: Page
  /** course id, note id or quiz id, depending on the page */
  id?: string
  /** sub-view, e.g. practice tab */
  view?: string
}

export type ThemePref = 'system' | 'light' | 'dark'
export type LocalePref = 'zh-CN' | 'en'

export interface Toast {
  id: number
  text: string
  kind: 'info' | 'error'
}

interface UIState {
  route: Route
  history: Route[]
  go: (r: Route) => void
  back: () => void

  assistantOpen: boolean
  setAssistant: (open: boolean) => void
  assistantDraft: string | null
  askAssistant: (text: string) => void

  paletteOpen: boolean
  setPalette: (open: boolean) => void

  capture: { open: boolean; text?: string }
  openCapture: (text?: string) => void
  closeCapture: () => void

  photoImport: { open: boolean; noteId?: string }
  openPhotoImport: (noteId?: string) => void
  closePhotoImport: () => void

  newTask: { open: boolean; courseId?: string; due?: string }
  /** due: value for a datetime-local input (yyyy-MM-ddTHH:mm) */
  openNewTask: (courseId?: string, due?: string) => void
  closeNewTask: () => void

  sidebarCollapsed: boolean
  toggleSidebar: () => void

  theme: ThemePref
  setTheme: (t: ThemePref) => void
  locale: LocalePref
  setLocale: (l: LocalePref) => void

  syncing: boolean
  setSyncing: (b: boolean) => void

  toasts: Toast[]
  notify: (text: string, kind?: Toast['kind']) => void
  dismiss: (id: number) => void
}

const stored = <T extends string>(key: string, fallback: T): T => (localStorage.getItem(key) as T) || fallback

let toastSeq = 0

export const useUI = create<UIState>((set, get) => ({
  route: { page: 'today' },
  history: [],
  go: (r) => {
    const cur = get().route
    if (cur.page === r.page && cur.id === r.id && cur.view === r.view) return
    set({ route: r, history: [...get().history.slice(-30), cur] })
  },
  back: () => {
    const h = get().history
    if (!h.length) return
    set({ route: h[h.length - 1], history: h.slice(0, -1) })
  },

  assistantOpen: false,
  setAssistant: (open) => set({ assistantOpen: open }),
  assistantDraft: null,
  askAssistant: (text) => set({ assistantOpen: true, assistantDraft: text }),

  paletteOpen: false,
  setPalette: (open) => set({ paletteOpen: open }),

  capture: { open: false },
  openCapture: (text) => set({ capture: { open: true, text } }),
  closeCapture: () => set({ capture: { open: false } }),

  photoImport: { open: false },
  openPhotoImport: (noteId) => set({ photoImport: { open: true, noteId } }),
  closePhotoImport: () => set({ photoImport: { open: false } }),

  newTask: { open: false },
  openNewTask: (courseId, due) => set({ newTask: { open: true, courseId, due } }),
  closeNewTask: () => set({ newTask: { open: false } }),

  sidebarCollapsed: localStorage.getItem('sb.sidebar') === 'collapsed',
  toggleSidebar: () => {
    const v = !get().sidebarCollapsed
    localStorage.setItem('sb.sidebar', v ? 'collapsed' : 'open')
    set({ sidebarCollapsed: v })
  },

  theme: stored<ThemePref>('sb.theme', 'system'),
  setTheme: (theme) => {
    localStorage.setItem('sb.theme', theme)
    set({ theme })
  },
  locale: stored<LocalePref>('sb.locale', navigator.language.startsWith('zh') ? 'zh-CN' : 'en'),
  setLocale: (locale) => {
    localStorage.setItem('sb.locale', locale)
    set({ locale })
  },

  syncing: false,
  setSyncing: (syncing) => set({ syncing }),

  toasts: [],
  notify: (text, kind = 'info') => {
    const id = ++toastSeq
    set({ toasts: [...get().toasts, { id, text, kind }] })
    setTimeout(() => get().dismiss(id), kind === 'error' ? 6000 : 3200)
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) })
}))
