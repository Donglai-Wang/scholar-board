import {
  BookOpen,
  CalendarDays,
  ChevronDown,
  ChevronsLeft,
  Database,
  GraduationCap,
  Landmark,
  Languages,
  Monitor,
  Moon,
  NotebookPen,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Sun,
  SunMedium,
  Target
} from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CourseDot, cx, Icon, IconButton, Menu } from '../components/ui'
import { kbd } from '../lib/platform'
import { letterFor } from '../lib/grading'
import { useCurrentCourses, useKV, usePercentages } from '../lib/hooks'
import { useUI, type Page } from '../lib/store'
import { relativeTime } from '../lib/dates'
import { syncCanvas } from '../lib/sync'
import { errorText } from '../lib/ai'
import type { LucideIcon } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db'

export const NAV: { page: Page; icon: LucideIcon; key: string }[] = [
  { page: 'today', icon: SunMedium, key: 'nav.today' },
  { page: 'grades', icon: GraduationCap, key: 'nav.grades' },
  { page: 'planner', icon: CalendarDays, key: 'nav.planner' },
  { page: 'notes', icon: NotebookPen, key: 'nav.notes' },
  { page: 'practice', icon: Target, key: 'nav.practice' },
  { page: 'admissions', icon: Landmark, key: 'nav.admissions' }
]

function NavRow({
  icon,
  label,
  active,
  onClick,
  shortcut,
  trailing
}: {
  icon?: LucideIcon
  label: ReactNode
  active?: boolean
  onClick: () => void
  shortcut?: string
  trailing?: ReactNode
}): ReactNode {
  return (
    <button
      onClick={onClick}
      className={cx(
        'group flex h-[30px] w-full items-center gap-2.5 rounded-md px-2 text-left text-sm transition-colors duration-100',
        active ? 'bg-active font-medium text-fg' : 'text-fg-2 hover:bg-hover hover:text-fg'
      )}
    >
      {icon && <Icon icon={icon} className={active ? 'text-fg' : 'text-fg-2'} />}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {trailing}
      {shortcut && <span className="hidden text-meta text-fg-3 group-hover:inline">{shortcut}</span>}
    </button>
  )
}

function ProfileMenu(): ReactNode {
  const { t } = useTranslation()
  const name = useKV('profileName', '')
  const mode = useKV<string>('mode', '')
  const { go, theme, setTheme, locale, setLocale } = useUI()
  const initial = (name || 'S').trim().charAt(0).toUpperCase()
  return (
    <Menu
      trigger={
        <button className="no-drag flex h-7 max-w-full min-w-0 items-center gap-2 rounded-md px-1.5 hover:bg-hover">
          <span className="flex h-5 w-5 items-center justify-center rounded-sm bg-fg text-[11px] font-semibold text-bg">{initial}</span>
          <span className="truncate text-sm font-medium">{name || 'Scholar Board'}</span>
          <Icon icon={ChevronDown} size={14} className="text-fg-3" />
        </button>
      }
      items={[
        { label: mode === 'demo' ? t('profile.demoMode') : mode === 'canvas' ? t('profile.canvasMode') : t('profile.manualMode'), icon: Database, onSelect: () => go({ page: 'settings' }) },
        'separator',
        { label: t('settings.themeLight'), icon: Sun, checked: theme === 'light', onSelect: () => setTheme('light') },
        { label: t('settings.themeDark'), icon: Moon, checked: theme === 'dark', onSelect: () => setTheme('dark') },
        { label: t('settings.themeSystem'), icon: Monitor, checked: theme === 'system', onSelect: () => setTheme('system') },
        'separator',
        { label: locale === 'en' ? '切换到中文' : 'Switch to English', icon: Languages, onSelect: () => setLocale(locale === 'en' ? 'zh-CN' : 'en') },
        { label: t('nav.settings'), icon: Settings, shortcut: kbd('Ctrl+,'), onSelect: () => go({ page: 'settings' }) }
      ]}
    />
  )
}

function SyncStatus(): ReactNode {
  const { t } = useTranslation()
  const mode = useKV<string>('mode', '')
  const lastSync = useKV<number | null>('lastSync', null)
  const { syncing, setSyncing, notify } = useUI()
  if (mode === 'demo') return <div className="px-2 text-meta text-fg-3">{t('sidebar.demoData')}</div>
  if (mode !== 'canvas') return <div className="px-2 text-meta text-fg-3">{t('sidebar.manualData')}</div>
  const run = async (): Promise<void> => {
    setSyncing(true)
    try {
      await syncCanvas()
      notify(t('sync.done'))
    } catch (e) {
      notify(errorText(e), 'error')
    } finally {
      setSyncing(false)
    }
  }
  return (
    <div className="flex items-center justify-between pl-2">
      <span className="text-meta text-fg-3">
        {syncing ? t('sync.syncing') : lastSync ? t('sidebar.synced', { time: relativeTime(lastSync) }) : t('sidebar.neverSynced')}
      </span>
      <IconButton icon={RefreshCw} label={t('sync.now')} size="sm" onClick={run} disabled={syncing} className={syncing ? 'animate-spin' : ''} />
    </div>
  )
}

export function Sidebar(): ReactNode {
  const { t } = useTranslation()
  const { route, go, setPalette, assistantOpen, setAssistant, toggleSidebar } = useUI()
  const courses = useCurrentCourses()
  const pctOf = usePercentages()
  // Badge on Today: overdue count (red), otherwise how many are due today.
  const counts = useLiveQuery(async () => {
    const now = new Date()
    const end = new Date(now)
    end.setHours(23, 59, 59, 999)
    const open = (await db.tasks.toArray()).filter((x) => !x.done && x.dueAt)
    const overdue = open.filter((x) => new Date(x.dueAt!) < now && now.getTime() - new Date(x.dueAt!).getTime() < 14 * 86400000).length
    const today = open.filter((x) => new Date(x.dueAt!) >= now && new Date(x.dueAt!) <= end).length
    return { overdue, today }
  }, [])

  return (
    <aside className="flex h-full w-60 shrink-0 flex-col border-r border-line bg-sidebar">
      <div className="drag flex h-10 shrink-0 items-center justify-between gap-1 pr-2 pl-2.5 traffic:pl-[80px]">
        <div className="flex min-w-0 flex-1">
          <ProfileMenu />
        </div>
        <div className="no-drag">
          <IconButton icon={ChevronsLeft} label={t('sidebar.collapse')} shortcut={kbd('Ctrl+\\')} size="sm" onClick={toggleSidebar} />
        </div>
      </div>

      <div className="space-y-px px-2 pt-1">
        <NavRow icon={Search} label={t('nav.search')} onClick={() => setPalette(true)} shortcut={kbd('Ctrl+K')} />
        <NavRow icon={Sparkles} label="Scholar AI" active={assistantOpen} onClick={() => setAssistant(!assistantOpen)} shortcut={kbd('Ctrl+J')} />
      </div>

      <nav className="mt-3 space-y-px px-2">
        {NAV.map((n, i) => (
          <NavRow
            key={n.page}
            icon={n.icon}
            label={t(n.key)}
            active={route.page === n.page}
            onClick={() => go({ page: n.page })}
            shortcut={kbd(`Ctrl+${i + 1}`)}
            trailing={n.page === 'today' && (counts?.overdue || counts?.today) ? (
              <span
                className={cx('min-w-[18px] rounded-sm px-1 text-center text-[11px] leading-[18px] font-medium tabular group-hover:hidden', counts.overdue ? 'text-bad' : 'text-fg-3')}
                style={counts.overdue ? { background: 'color-mix(in srgb, var(--bad) 12%, transparent)' } : undefined}
              >
                {counts.overdue || counts.today}
              </span>
            ) : undefined}
          />
        ))}
      </nav>

      <div className="mt-5 min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        <div className="flex h-7 items-center px-2 text-meta font-medium text-fg-3">{t('sidebar.courses')}</div>
        <div className="space-y-px">
          {courses?.map((c) => {
            const pct = pctOf?.(c) ?? null
            return (
              <NavRow
                key={c.id}
                label={
                  <span className="flex items-center gap-2.5">
                    <CourseDot color={c.color} className="mx-[4px]" />
                    <span className="truncate">{c.displayName}</span>
                  </span>
                }
                active={route.page === 'course' && route.id === c.id}
                onClick={() => go({ page: 'course', id: c.id })}
                trailing={pct !== null ? <span className="text-meta text-fg-3 tabular">{letterFor(pct).letter}</span> : undefined}
              />
            )
          })}
          {courses && courses.length === 0 && <p className="px-2 py-1 text-meta text-fg-3">{t('sidebar.noCourses')}</p>}
        </div>
      </div>

      <div className="shrink-0 space-y-1 border-t border-line px-2 py-2">
        <NavRow icon={Settings} label={t('nav.settings')} active={route.page === 'settings'} onClick={() => go({ page: 'settings' })} />
        <SyncStatus />
      </div>
    </aside>
  )
}

export const PAGE_ICON: Record<Page, LucideIcon> = {
  today: SunMedium,
  grades: GraduationCap,
  planner: CalendarDays,
  notes: NotebookPen,
  practice: Target,
  admissions: Landmark,
  settings: Settings,
  course: BookOpen
}
