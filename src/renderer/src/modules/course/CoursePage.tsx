import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarClock, FileText, GraduationCap, ListTodo, NotebookPen, Plus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Page } from '../../components/Page'
import { TaskPanel, TaskRow } from '../../components/tasks'
import { Button, CourseDot, Icon, SectionLabel, Tabs } from '../../components/ui'
import { relativeTime } from '../../lib/dates'
import { db, uid, type Task } from '../../lib/db'
import { useAllCourses, usePercentages } from '../../lib/hooks'
import { useUI } from '../../lib/store'
import { periodInfo } from '../../lib/timetable'
import { CourseGradeDetail, CourseSettings, GradeHeadline } from '../grades/CourseGrade'
import { weekdayShort } from '../../lib/dates'
import { addDays, startOfWeek } from 'date-fns'

export function CoursePage({ id }: { id: string }): ReactNode {
  const { t } = useTranslation()
  const courses = useAllCourses()
  const pctOf = usePercentages()
  const { go, openNewTask } = useUI()
  const course = courses?.find((c) => c.id === id)
  const [tab, setTab] = useState<'overview' | 'grades' | 'settings'>('overview')
  const [open, setOpen] = useState<Task | null>(null)
  const openTask = useLiveQuery(async () => (open ? db.tasks.get(open.id) : undefined), [open?.id])

  // Tasks and notes follow the course across quarters (same baseName).
  const siblings = (courses ?? []).filter((c) => course && c.baseName === course.baseName).map((c) => c.id)
  const tasks = useLiveQuery(async () => (siblings.length ? db.tasks.where('courseId').anyOf(siblings).toArray() : []), [siblings.join()])
  const notes = useLiveQuery(
    async () => (siblings.length ? (await db.notes.where('courseId').anyOf(siblings).toArray()).sort((a, b) => b.updatedAt - a.updatedAt) : []),
    [siblings.join()]
  )

  if (!course) return <Page title="">{null}</Page>
  const pct = pctOf?.(course) ?? null
  const openTasks = (tasks ?? []).filter((x) => !x.done).sort((a, b) => (a.dueAt ?? '9').localeCompare(b.dueAt ?? '9'))
  const monday = startOfWeek(new Date(), { weekStartsOn: 1 })
  const slotText = [...course.slots]
    .sort((a, b) => a.day - b.day || a.period - b.period)
    .map((s) => `${weekdayShort(addDays(monday, s.day))} P${s.period} ${periodInfo(s.period)?.start ?? ''}`)

  const newNote = async (): Promise<void> => {
    const nid = uid()
    await db.notes.add({ id: nid, courseId: course.id, title: '', blocks: null, markdown: '', origin: 'manual', createdAt: Date.now(), updatedAt: Date.now() })
    go({ page: 'notes', id: nid })
  }

  return (
    <Page
      title={
        <span className="flex items-center gap-3">
          <CourseDot color={course.color} className="h-3 w-3" />
          {course.displayName}
        </span>
      }
      meta={[course.teacher, course.quarter ? `${course.year.replace('-', '–')} Q${course.quarter}` : '', t(`level.${course.level}`), t('grades.creditsN', { n: course.credits })]
        .filter(Boolean)
        .join(' · ')}
      tabs={
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { value: 'overview', label: t('course.overview') },
            { value: 'grades', label: t('course.grades') },
            { value: 'settings', label: t('course.settings') }
          ]}
        />
      }
    >
      {tab === 'overview' && (
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-14">
          <div className="space-y-8">
            <section>
              <SectionLabel icon={GraduationCap} action={<Button variant="ghost" size="sm" onClick={() => setTab('grades')}>{t('course.details')}</Button>}>
                {t('course.thisQuarter')}
              </SectionLabel>
              <div className="mt-2">
                <GradeHeadline pct={pct} level={course.level} />
              </div>
            </section>
            <section>
              <SectionLabel icon={ListTodo} count={openTasks.length} action={<Button variant="ghost" size="sm" icon={Plus} onClick={() => openNewTask(course.id)}>{t('common.add')}</Button>}>
                {t('course.tasks')}
              </SectionLabel>
              <div className="mt-1">
                {openTasks.length ? (
                  openTasks.map((x) => <TaskRow key={x.id} task={x} showCourse={false} onOpen={setOpen} />)
                ) : (
                  <p className="py-2 text-sm text-fg-3">{t('course.noTasks')}</p>
                )}
              </div>
            </section>
          </div>
          <div className="space-y-8">
            <section>
              <SectionLabel icon={NotebookPen} count={notes?.length ?? 0} action={<Button variant="ghost" size="sm" icon={Plus} onClick={newNote}>{t('notes.new')}</Button>}>
                {t('nav.notes')}
              </SectionLabel>
              <div className="mt-1">
                {notes?.length ? (
                  notes.map((n) => (
                    <button key={n.id} onClick={() => go({ page: 'notes', id: n.id })} className="-mx-2 flex w-[calc(100%+16px)] items-center gap-2.5 rounded-md px-2 py-2 text-left hover:bg-hover">
                      <Icon icon={FileText} size={15} className="text-fg-3" />
                      <span className="flex-1 truncate text-sm">{n.title || t('notes.untitled')}</span>
                      <span className="text-meta text-fg-3">{relativeTime(n.updatedAt)}</span>
                    </button>
                  ))
                ) : (
                  <p className="py-2 text-sm text-fg-3">{t('course.noNotes')}</p>
                )}
              </div>
            </section>
            <section>
              <SectionLabel icon={CalendarClock}>{t('course.schedule')}</SectionLabel>
              <div className="mt-1 text-sm text-fg-2">
                {slotText.length ? slotText.map((s) => <div key={s} className="py-1 tabular">{s}</div>) : <p className="py-2 text-fg-3">{t('course.noSlots')}</p>}
              </div>
            </section>
          </div>
        </div>
      )}
      {tab === 'grades' && (
        <div className="max-w-[640px] space-y-7">
          <GradeHeadline pct={pct} level={course.level} />
          <CourseGradeDetail course={course} pct={pct} />
        </div>
      )}
      {tab === 'settings' && (
        <div className="max-w-[560px]">
          <CourseSettings course={course} />
        </div>
      )}
      <TaskPanel task={openTask ?? null} onClose={() => setOpen(null)} />
    </Page>
  )
}
