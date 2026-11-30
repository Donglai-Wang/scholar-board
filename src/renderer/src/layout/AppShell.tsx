import { Command } from 'cmdk'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowLeft,
  Camera,
  ChevronsRight,
  CalendarRange,
  ClipboardPaste,
  Landmark,
  FileText,
  Moon,
  Plus,
  RefreshCw,
  Sparkles,
  Sun
} from 'lucide-react'
import { Dialog as RDialog } from 'radix-ui'
import { useEffect, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CourseDot, cx, Icon, IconButton } from '../components/ui'
import { isMac, kbd, modKey } from '../lib/platform'
import { db } from '../lib/db'
import { useCourseMap, useCurrentCourses, useKV } from '../lib/hooks'
import { useUI, type Route } from '../lib/store'
import { syncCanvas } from '../lib/sync'
import { errorText } from '../lib/ai'
import { NAV, PAGE_ICON, Sidebar } from './Sidebar'
import { X, AlertCircle } from 'lucide-react'

function useBreadcrumb(route: Route): string {
  const { t } = useTranslation()
  const courses = useCourseMap()
  const note = useLiveQuery(async () => (route.page === 'notes' && route.id ? db.notes.get(route.id) : undefined), [route.page, route.id])
  if (route.page === 'course') return courses.get(route.id ?? '')?.displayName ?? t('nav.course')
  if (route.page === 'notes' && note) return `${t('nav.notes')} / ${note.title || t('notes.untitled')}`
  return t(`nav.${route.page}`)
}

function TopBar(): ReactNode {
  const { t } = useTranslation()
  const { route, history, back, sidebarCollapsed, toggleSidebar, assistantOpen, setAssistant } = useUI()
  const crumb = useBreadcrumb(route)
  return (
    <div className={cx('drag flex h-10 shrink-0 items-center gap-1 pr-[150px] pl-3 mac:pr-3', sidebarCollapsed && 'traffic:pl-[84px]')}>
      <div className="no-drag flex items-center gap-0.5">
        {sidebarCollapsed && <IconButton icon={ChevronsRight} label={t('sidebar.expand')} shortcut={kbd('Ctrl+\\')} onClick={toggleSidebar} />}
        <IconButton icon={ArrowLeft} label={t('topbar.back')} shortcut={kbd(isMac ? 'Ctrl+[' : 'Alt+←')} onClick={back} disabled={!history.length} />
      </div>
      <div className="flex min-w-0 items-center gap-2 pl-1 text-sm text-fg-2">
        <Icon icon={PAGE_ICON[route.page]} size={15} className="text-fg-3" />
        <span className="truncate">{crumb}</span>
      </div>
      <div className="flex-1" />
      <div className="no-drag">
        <IconButton icon={Sparkles} label="Scholar AI" shortcut={kbd('Ctrl+J')} active={assistantOpen} onClick={() => setAssistant(!assistantOpen)} />
      </div>
    </div>
  )
}

function Palette(): ReactNode {
  const { t } = useTranslation()
  const ui = useUI()
  const courses = useCurrentCourses()
  const mode = useKV<string>('mode', '')
  const notes = useLiveQuery(() => db.notes.orderBy('updatedAt').reverse().limit(50).toArray(), [])
  const run = (fn: () => void) => () => {
    ui.setPalette(false)
    fn()
  }
  const item = 'flex h-9 items-center gap-2.5 rounded-md px-2.5 text-sm text-fg data-[selected=true]:bg-hover'
  const group = '[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-meta [&_[cmdk-group-heading]]:text-fg-3'

  return (
    <RDialog.Root open={ui.paletteOpen} onOpenChange={ui.setPalette}>
      <RDialog.Portal>
        <RDialog.Overlay className="fixed inset-0 z-40 bg-black/20 dark:bg-black/50" />
        <RDialog.Content className="anim-pop fixed top-[14vh] left-1/2 z-50 w-[600px] max-w-[calc(100vw-48px)] -translate-x-1/2 overflow-hidden rounded-lg border border-line bg-raised shadow-pop outline-none">
          <RDialog.Title className="sr-only">{t('palette.title')}</RDialog.Title>
          <RDialog.Description className="sr-only">{t('palette.placeholder')}</RDialog.Description>
          <Command loop>
            <Command.Input
              autoFocus
              placeholder={t('palette.placeholder')}
              className="h-12 w-full border-b border-line bg-transparent px-4 text-base outline-none placeholder:text-fg-3"
            />
            <Command.List className="max-h-[380px] overflow-y-auto p-1.5">
              <Command.Empty className="py-8 text-center text-sm text-fg-3">{t('palette.empty')}</Command.Empty>
              <Command.Group heading={t('palette.actions')} className={group}>
                <Command.Item className={item} onSelect={run(() => ui.openCapture())}>
                  <Icon icon={ClipboardPaste} className="text-fg-2" />
                  {t('actions.capture')}
                </Command.Item>
                <Command.Item className={item} onSelect={run(() => ui.openNewTask())}>
                  <Icon icon={Plus} className="text-fg-2" />
                  {t('actions.newTask')}
                </Command.Item>
                <Command.Item className={item} onSelect={run(() => ui.openPhotoImport())}>
                  <Icon icon={Camera} className="text-fg-2" />
                  {t('actions.photoImport')}
                </Command.Item>
                <Command.Item className={item} onSelect={run(() => ui.go({ page: 'admissions', view: 'schools' }))}>
                  <Icon icon={Landmark} className="text-fg-2" />
                  {t('palette.openSchools')}
                </Command.Item>
                <Command.Item className={item} onSelect={run(() => ui.go({ page: 'admissions', view: 'roadmap' }))}>
                  <Icon icon={CalendarRange} className="text-fg-2" />
                  {t('palette.openRoadmap')}
                </Command.Item>
                <Command.Item className={item} onSelect={run(() => ui.setAssistant(true))}>
                  <Icon icon={Sparkles} className="text-fg-2" />
                  {t('actions.askAi')}
                </Command.Item>
                {mode === 'canvas' && (
                  <Command.Item
                    className={item}
                    onSelect={run(async () => {
                      ui.setSyncing(true)
                      try {
                        await syncCanvas()
                        ui.notify(t('sync.done'))
                      } catch (e) {
                        ui.notify(errorText(e), 'error')
                      } finally {
                        ui.setSyncing(false)
                      }
                    })}
                  >
                    <Icon icon={RefreshCw} className="text-fg-2" />
                    {t('sync.now')}
                  </Command.Item>
                )}
                <Command.Item
                  className={item}
                  onSelect={run(() => ui.setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'))}
                >
                  <Icon icon={document.documentElement.dataset.theme === 'dark' ? Sun : Moon} className="text-fg-2" />
                  {t('actions.toggleTheme')}
                </Command.Item>
              </Command.Group>
              <Command.Group heading={t('palette.goto')} className={group}>
                {NAV.map((n) => (
                  <Command.Item key={n.page} className={item} onSelect={run(() => ui.go({ page: n.page }))}>
                    <Icon icon={n.icon} className="text-fg-2" />
                    {t(n.key)}
                  </Command.Item>
                ))}
              </Command.Group>
              {!!courses?.length && (
                <Command.Group heading={t('sidebar.courses')} className={group}>
                  {courses.map((c) => (
                    <Command.Item key={c.id} value={`course ${c.displayName} ${c.teacher}`} className={item} onSelect={run(() => ui.go({ page: 'course', id: c.id }))}>
                      <CourseDot color={c.color} className="mx-1" />
                      {c.displayName}
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
              {!!notes?.length && (
                <Command.Group heading={t('nav.notes')} className={group}>
                  {notes.map((n) => (
                    <Command.Item key={n.id} value={`note ${n.title} ${n.id}`} className={item} onSelect={run(() => ui.go({ page: 'notes', id: n.id }))}>
                      <Icon icon={FileText} className="text-fg-2" />
                      <span className="truncate">{n.title || t('notes.untitled')}</span>
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
            </Command.List>
          </Command>
        </RDialog.Content>
      </RDialog.Portal>
    </RDialog.Root>
  )
}

function Toasts(): ReactNode {
  const { toasts, dismiss } = useUI()
  return (
    <div className="pointer-events-none fixed right-5 bottom-5 z-[60] flex flex-col items-end gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="anim-pop pointer-events-auto flex max-w-[380px] items-start gap-2 rounded-md border border-line bg-raised py-2 pr-2 pl-3 text-sm shadow-pop"
        >
          {t.kind === 'error' && <Icon icon={AlertCircle} size={15} className="mt-[3px] text-bad" />}
          <span className="flex-1 py-px">{t.text}</span>
          <button onClick={() => dismiss(t.id)} className="rounded-sm p-0.5 text-fg-3 hover:bg-hover hover:text-fg" aria-label="Dismiss">
            <Icon icon={X} size={14} />
          </button>
        </div>
      ))}
    </div>
  )
}

function useShortcuts(): void {
  const ui = useUI()
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const mod = modKey(e)
      const inEditor = (e.target as HTMLElement | null)?.closest?.('[contenteditable="true"]')
      if (mod && (e.key === 'k' || e.key === 'p') && !(inEditor && e.key === 'k')) {
        e.preventDefault()
        ui.setPalette(!useUI.getState().paletteOpen)
      } else if (mod && e.key === 'j') {
        e.preventDefault()
        ui.setAssistant(!useUI.getState().assistantOpen)
      } else if (mod && e.key === '\\') {
        e.preventDefault()
        ui.toggleSidebar()
      } else if (mod && e.key === ',') {
        e.preventDefault()
        ui.go({ page: 'settings' })
      } else if (mod && !e.shiftKey && /^[1-6]$/.test(e.key)) {
        e.preventDefault()
        ui.go({ page: NAV[Number(e.key) - 1].page })
      } else if (mod && e.key === 'n' && !inEditor) {
        e.preventDefault()
        ui.openNewTask()
      } else if (isMac ? mod && e.key === '[' && !inEditor : e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault()
        ui.back()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ui])
}

export function AppShell({ children, assistant, overlays }: { children: ReactNode; assistant: ReactNode; overlays: ReactNode }): ReactNode {
  const { sidebarCollapsed, assistantOpen } = useUI()
  useShortcuts()
  return (
    <div className="flex h-full">
      {!sidebarCollapsed && <Sidebar />}
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <div className="flex min-h-0 flex-1">
          <div className="relative min-w-0 flex-1">
            <main className="absolute inset-0 overflow-y-auto" id="main-scroll">
              {children}
            </main>
            <div id="panel-root" />
          </div>
          {assistantOpen && assistant}
        </div>
      </div>
      <Palette />
      <Toasts />
      {overlays}
    </div>
  )
}
