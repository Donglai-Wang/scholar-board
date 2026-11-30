import { useEffect, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { NewTaskDialog } from './components/tasks'
import { TooltipProvider } from './components/ui'
import { AppShell } from './layout/AppShell'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './lib/db'
import { useUI } from './lib/store'
import { AssistantPanel } from './modules/assistant/AssistantPanel'
import { CoursePage } from './modules/course/CoursePage'
import { GradesPage } from './modules/grades/GradesPage'
import { NotesPage } from './modules/notes/NotesPage'
import { PhotoImportDialog } from './modules/notes/PhotoImport'
import { CaptureDialog } from './modules/planner/CaptureDialog'
import { PlannerPage } from './modules/planner/PlannerPage'
import { PracticePage } from './modules/practice/PracticePage'
import { Onboarding } from './modules/settings/Onboarding'
import { SettingsPage } from './modules/settings/SettingsPage'
import { TodayPage } from './modules/today/TodayPage'
import { AdmissionsPage } from './modules/admissions/AdmissionsPage'
import { syncMilestoneTasks } from './lib/admissions'

function useTheme(): void {
  const pref = useUI((s) => s.theme)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = (): void => {
      const dark = pref === 'dark' || (pref === 'system' && mq.matches)
      document.documentElement.dataset.theme = dark ? 'dark' : 'light'
      const css = getComputedStyle(document.documentElement)
      window.api.app.setTitleBarTheme({ color: css.getPropertyValue('--bg').trim(), symbol: css.getPropertyValue('--text-2').trim(), theme: pref })
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [pref])
}

function useLocale(): void {
  const locale = useUI((s) => s.locale)
  const { i18n } = useTranslation()
  useEffect(() => {
    i18n.changeLanguage(locale)
    document.documentElement.lang = locale
    window.api.app.setLocale(locale)
  }, [locale, i18n])
}

function Routes(): ReactNode {
  const route = useUI((s) => s.route)
  switch (route.page) {
    case 'today':
      return <TodayPage />
    case 'grades':
      return <GradesPage />
    case 'planner':
      return <PlannerPage />
    case 'notes':
      return <NotesPage id={route.id} />
    case 'practice':
      return <PracticePage id={route.id} view={route.view} />
    case 'course':
      return <CoursePage key={route.id} id={route.id!} />
    case 'admissions':
      return <AdmissionsPage view={route.view} />
    case 'settings':
      return <SettingsPage />
  }
}

export function App(): ReactNode {
  useTheme()
  useLocale()
  const boot = useLiveQuery(async () => ({ onboarded: Boolean((await db.kv.get('onboarded'))?.value) }), [])
  const route = useUI((s) => s.route)

  // Roadmap milestones that are now close enough flow into the planner.
  useEffect(() => {
    if (boot?.onboarded) syncMilestoneTasks().catch(() => undefined)
  }, [boot?.onboarded])

  // Commands from the native macOS menu.
  useEffect(
    () =>
      window.api.app.onCommand((cmd) => {
        if (cmd === 'settings' && boot?.onboarded) useUI.getState().go({ page: 'settings' })
      }),
    [boot?.onboarded]
  )

  // Scroll to top on navigation.
  useEffect(() => {
    document.getElementById('main-scroll')?.scrollTo({ top: 0 })
  }, [route.page, route.id])

  return (
    <TooltipProvider>
      {!boot ? null : !boot.onboarded ? (
        <Onboarding />
      ) : (
        <AppShell
          assistant={<AssistantPanel />}
          overlays={
            <>
              <CaptureDialog />
              <NewTaskDialog />
              <PhotoImportDialog />
            </>
          }
        >
          <Routes />
        </AppShell>
      )}
    </TooltipProvider>
  )
}

