import { addDays, differenceInCalendarDays, format, isSameDay, startOfDay, subDays } from 'date-fns'
import { useLiveQuery } from 'dexie-react-hooks'
import { AlertTriangle, CalendarCheck, CalendarClock, ChevronRight, ClipboardPaste, Clock, GraduationCap, Lightbulb, ListTodo } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { DueTag, Insight, InsightItem, StatRow, StatTile, Tag, type Tone } from '../../components/kit'
import { Page } from '../../components/Page'
import { TaskPanel, TaskRow } from '../../components/tasks'
import { Button, CourseDot, cx, Icon, Input, SectionLabel } from '../../components/ui'
import { AiError, chatJson, errorText } from '../../lib/ai'
import { dayPart, dueLabel, fullDate, weekdayIndex, weekdayLong, weekdayShort } from '../../lib/dates'
import { db, getKV, setKV, uid, type Course, type Task } from '../../lib/db'
import { fmtGpa, letterFor } from '../../lib/grading'
import { useCourseMap, useCurrentCourses, useGpaSummary, useKV, usePercentages, useTerm } from '../../lib/hooks'
import { briefMessages, briefSchema, captureMessages, captureSchema, type Brief as BriefData } from '../../lib/prompts'
import { useUI } from '../../lib/store'
import { readStored } from '../../lib/structured'
import { BELL, LAST_PERIOD_BY_DAY, meetingsOn, toMinutes } from '../../lib/timetable'
import { useNow } from '../../lib/useNow'

/** The school day to show: today until the last class ends, otherwise the next school day. */
function classDay(now: Date): { date: Date; when: 'today' | 'tomorrow' | 'later' } {
  const wd = weekdayIndex(now)
  const endOfDay = wd <= 4 ? toMinutes(BELL.find((b) => b.period === LAST_PERIOD_BY_DAY[wd])!.end) : 0
  if (wd <= 4 && now.getHours() * 60 + now.getMinutes() < endOfDay) return { date: now, when: 'today' }
  let d = addDays(now, 1)
  while (weekdayIndex(d) > 4) d = addDays(d, 1)
  return { date: d, when: differenceInCalendarDays(d, now) === 1 ? 'tomorrow' : 'later' }
}

function Schedule({ courses, now }: { courses: Course[]; now: Date }): ReactNode {
  const { t } = useTranslation()
  const { go } = useUI()
  const [showPast, setShowPast] = useState(false)
  const { date, when } = classDay(now)
  const wd = weekdayIndex(date)
  const meetings = meetingsOn(wd, courses)
  const byId = new Map(courses.map((c) => [c.id, c]))
  const last = LAST_PERIOD_BY_DAY[wd]
  const lastClass = meetings.at(-1)?.period ?? 0
  const minutes = now.getHours() * 60 + now.getMinutes()
  const isToday = when === 'today'

  const rows = BELL.filter((b) => b.period <= Math.min(last, Math.max(lastClass, 8)))
  const isPast = (end: string): boolean => isToday && minutes >= toMinutes(end)
  const past = rows.filter((b) => isPast(b.end))
  const pastClasses = past.filter((b) => meetings.some((m) => m.period === b.period)).length
  const visible = showPast ? rows : rows.filter((b) => !isPast(b.end))
  const nextPeriod = isToday ? meetings.find((m) => toMinutes(m.start) > minutes)?.period : undefined
  const title = when === 'today' ? t('today.classesToday') : when === 'tomorrow' ? t('today.classesTomorrow') : t('today.classesOn', { day: weekdayLong(date) })

  return (
    <section>
      <SectionLabel icon={CalendarClock} count={meetings.length}>
        {title}
      </SectionLabel>
      {meetings.length === 0 ? (
        <p className="py-3 text-sm text-fg-3">{t('today.noClasses')}</p>
      ) : (
        <div className="mt-1">
          {past.length > 0 && (
            <button onClick={() => setShowPast(!showPast)} className="mb-1 flex items-center gap-1 py-1 text-meta text-fg-3 hover:text-fg-2">
              <Icon icon={ChevronRight} size={13} className={cx('transition-transform', showPast && 'rotate-90')} />
              {t(showPast ? 'today.hidePast' : 'today.pastClasses', { count: pastClasses })}
            </button>
          )}
          {visible.map((b) => {
            const m = meetings.find((x) => x.period === b.period)
            const c = m ? byId.get(m.courseId) : undefined
            const start = toMinutes(b.start)
            const end = toMinutes(b.end)
            const live = isToday && minutes >= start && minutes < end
            const next = !live && b.period === nextPeriod
            const done = isPast(b.end)
            if (b.kind !== 'class') {
              return (
                <div key={b.period} className={cx('flex items-center gap-4 py-1.5', done && 'opacity-50')}>
                  <span className="w-[92px] text-meta text-fg-3 tabular">{b.start}</span>
                  <span className="text-meta text-fg-3">{t(b.kind === 'lunch' ? 'schedule.lunch' : 'schedule.rest')}</span>
                </div>
              )
            }
            return (
              <div
                key={b.period}
                onClick={() => c && go({ page: 'course', id: c.id })}
                className={cx(
                  '-mx-2 flex items-center gap-4 rounded-md px-2 py-2',
                  c && 'hover:bg-hover',
                  (live || next) && 'bg-sunken',
                  done && 'opacity-50'
                )}
              >
                <span className="w-[92px] text-sm text-fg-2 tabular">
                  {b.start}
                  <span className="text-fg-3"> – {b.end}</span>
                </span>
                <span className="h-8 w-[2px] shrink-0 rounded-full" style={{ background: c ? `var(--course-${c.color})` : 'var(--border)' }} />
                <div className="min-w-0 flex-1">
                  <div className={cx('truncate text-sm', c ? 'font-medium text-fg' : 'text-fg-3')}>{c ? c.displayName : t('schedule.free')}</div>
                  <div className="text-meta text-fg-3">
                    P{b.period}
                    {c?.teacher ? ` · ${c.teacher}` : ''}
                  </div>
                </div>
                {live && <Tag tone="accent">{t('today.liveLeft', { count: end - minutes })}</Tag>}
                {next && c && <Tag>{t('today.nextIn', { count: start - minutes })}</Tag>}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

function QuickAdd(): ReactNode {
  const { t } = useTranslation()
  const { openCapture, notify } = useUI()
  const courses = useCurrentCourses() ?? []
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (): Promise<void> => {
    const v = text.trim()
    if (!v) return
    setBusy(true)
    try {
      const { tasks } = await chatJson(captureMessages(v, courses), captureSchema)
      if (tasks.length === 1 && tasks[0].confidence >= 0.6) {
        const it = tasks[0]
        await db.tasks.add({
          id: uid(),
          title: it.title,
          courseId: courses.some((c) => c.id === it.courseId) ? it.courseId : null,
          dueAt: it.due ? new Date(it.due).toISOString() : null,
          type: it.type,
          done: false,
          source: 'capture',
          note: v,
          createdAt: Date.now()
        })
        notify(t('tasks.addedWithDue', { title: it.title, due: dueLabel(it.due) }))
        setText('')
      } else {
        openCapture(v)
        setText('')
      }
    } catch {
      // AI unavailable: keep it as a plain to-do.
      await db.tasks.add({ id: uid(), title: v, courseId: null, dueAt: null, type: 'other', done: false, source: 'manual', createdAt: Date.now() })
      setText('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative">
      <Input
        value={text}
        disabled={busy}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && submit()}
        placeholder={busy ? t('today.quickAddBusy') : t('today.quickAdd')}
        className="h-9 pr-24"
      />
      <button
        onClick={() => openCapture()}
        className="absolute top-1/2 right-1.5 flex h-6 -translate-y-1/2 items-center gap-1 rounded-sm px-1.5 text-meta text-fg-3 hover:bg-hover hover:text-fg"
      >
        <Icon icon={ClipboardPaste} size={13} />
        {t('today.pasteNotice')}
      </button>
    </div>
  )
}

const BRIEF_ICON: Record<BriefData['items'][number]['kind'], { icon: LucideIcon; tone: Tone }> = {
  overdue: { icon: AlertTriangle, tone: 'bad' },
  due: { icon: Clock, tone: 'warn' },
  exam: { icon: GraduationCap, tone: 'info' },
  plan: { icon: CalendarCheck, tone: 'neutral' },
  tip: { icon: Lightbulb, tone: 'neutral' }
}

function Brief({ context, tasks, onOpen, now }: { context: string | null; tasks: Map<string, Task>; onOpen: (t: Task) => void; now: Date }): ReactNode {
  const { t, i18n } = useTranslation()
  const courses = useCourseMap()
  const key = `brief:${new Date().toDateString()}:${i18n.language}`
  const saved = useKV<unknown>(key, null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [noKey, setNoKey] = useState(false)
  const started = useRef(false)
  const { data, text } = readStored(saved, briefSchema)

  const generate = async (): Promise<void> => {
    if (!context) return
    setBusy(true)
    setError(null)
    try {
      const r = await chatJson(briefMessages(context), briefSchema, 0.4)
      await setKV(key, r)
    } catch (e) {
      if (e instanceof AiError && e.code === 'no_key') setNoKey(true)
      else setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (started.current || !context) return
    started.current = true
    getKV<unknown>(key, null).then((v) => {
      if (!readStored(v, briefSchema).data) generate()
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [context])

  if (!context || (noKey && !saved)) return null
  return (
    <Insight
      className="mb-9"
      label={t('today.brief')}
      onRefresh={generate}
      busy={busy}
      headline={data?.headline ?? text ?? (busy ? <span className="anim-pulse font-normal text-fg-3">{t('ai.thinking')}</span> : error ? <span className="text-sm font-normal text-fg-3">{error}</span> : null)}
    >
      {data?.items.length ? (
        <div>
          {data.items.map((it, i) => {
            const task = it.taskId ? tasks.get(it.taskId) : undefined
            const course = courses.get(task?.courseId ?? it.courseId ?? '')
            const { icon, tone } = BRIEF_ICON[it.kind]
            const when = task?.dueAt ?? it.when
            return (
              <InsightItem
                key={i}
                icon={icon}
                tone={tone}
                onClick={task ? () => onOpen(task) : undefined}
                trailing={when && !isNaN(new Date(when).getTime()) ? <DueTag iso={new Date(when).toISOString()} now={now} /> : undefined}
              >
                <span className="flex min-w-0 items-center gap-2">
                  {course && (
                    <span className="flex shrink-0 items-center gap-1.5 text-fg-3">
                      <CourseDot color={course.color} className="h-1.5 w-1.5" />
                      <span className="max-w-[200px] truncate">{course.displayName}</span>
                    </span>
                  )}
                  <span className="truncate text-fg">{it.title}</span>
                </span>
              </InsightItem>
            )
          })}
        </div>
      ) : null}
    </Insight>
  )
}

export function TodayPage(): ReactNode {
  const { t } = useTranslation()
  const now = useNow()
  const name = useKV('profileName', '')
  const courses = useCurrentCourses()
  const courseMap = useCourseMap()
  const tasks = useLiveQuery(() => db.tasks.toArray(), [])
  const summary = useGpaSummary()
  const term = useTerm()
  const pctOf = usePercentages()
  const { go } = useUI()
  const [open, setOpen] = useState<Task | null>(null)
  const [showStale, setShowStale] = useState(false)
  const openTask = useLiveQuery(async () => (open ? db.tasks.get(open.id) : undefined), [open?.id])
  const taskMap = useMemo(() => new Map((tasks ?? []).map((x) => [x.id, x])), [tasks])

  const groups = useMemo(() => {
    const today0 = startOfDay(now)
    const week = addDays(today0, 7)
    const list = (tasks ?? []).filter((x) => !x.done || (x.doneAt && isSameDay(new Date(x.doneAt), now)))
    const byDue = (a: Task, b: Task): number => (a.dueAt ?? '9').localeCompare(b.dueAt ?? '9')
    const allOverdue = list.filter((x) => !x.done && x.dueAt && new Date(x.dueAt) < now).sort(byDue)
    const cutoff = subDays(today0, 14)
    const overdue = allOverdue.filter((x) => new Date(x.dueAt!) >= cutoff)
    const stale = allOverdue.filter((x) => new Date(x.dueAt!) < cutoff)
    const today = list.filter((x) => x.dueAt && isSameDay(new Date(x.dueAt), now) && !allOverdue.includes(x)).sort(byDue)
    const soon = list.filter((x) => x.dueAt && new Date(x.dueAt) >= addDays(today0, 1) && new Date(x.dueAt) < week).sort(byDue)
    const later = list.filter((x) => !x.done && (!x.dueAt || new Date(x.dueAt) >= week)).sort(byDue)
    return { overdue, stale, allOverdue, today, soon, later }
  }, [tasks, now])

  const openTasks = (tasks ?? []).filter((x) => !x.done)
  const dueToday = groups.today.filter((x) => !x.done).length

  // Next class: later today, otherwise the first class of the next school day.
  const next = useMemo(() => {
    if (!courses) return null
    const mins = now.getHours() * 60 + now.getMinutes()
    const today = meetingsOn(weekdayIndex(now), courses).find((m) => toMinutes(m.start) > mins)
    if (today) return { m: today, day: null as Date | null, inMin: toMinutes(today.start) - mins }
    let d = addDays(now, 1)
    while (weekdayIndex(d) > 4) d = addDays(d, 1)
    const first = meetingsOn(weekdayIndex(d), courses)[0]
    return first ? { m: first, day: d, inMin: null } : null
  }, [courses, now])

  const briefContext = useMemo(() => {
    if (!courses || !tasks || !pctOf) return null
    const { date } = classDay(now)
    const classes = meetingsOn(weekdayIndex(date), courses).map((m) => `${m.start} ${courseMap.get(m.courseId)?.displayName}`)
    const line = (x: Task): string =>
      `- taskId ${x.id} | ${x.title} | course ${x.courseId ? `${courseMap.get(x.courseId)?.displayName} (courseId ${x.courseId})` : '—'} | ${x.type} | due ${x.dueAt ? `${format(new Date(x.dueAt), 'yyyy-MM-dd EEE HH:mm')} local, iso ${x.dueAt}` : 'none'}`
    const grades = courses
      .map((c) => ({ c, p: pctOf(c) }))
      .filter((x) => x.p !== null)
      .map((x) => `${x.c.displayName}: ${x.p!.toFixed(1)}% ${letterFor(x.p!).letter}`)
    return `Now: ${format(now, 'yyyy-MM-dd EEE HH:mm')} (local time, Asia/Shanghai)
Classes on ${date.toDateString()}: ${classes.join(', ') || 'none'}
Overdue:\n${groups.overdue.map(line).join('\n') || 'none'}
Due today:\n${groups.today.filter((x) => !x.done).map(line).join('\n') || 'none'}
Due in the next 7 days:\n${groups.soon.filter((x) => !x.done).map(line).join('\n') || 'none'}
Current quarter grades: ${grades.join('; ') || 'none'}`
  }, [courses, tasks, pctOf, groups, now, courseMap])

  const part = dayPart(now)
  const greeting = name ? t(`today.greetingName.${part}`, { name }) : t(`today.greeting.${part}`)
  const oldest = groups.allOverdue[0]?.dueAt ? differenceInCalendarDays(now, new Date(groups.allOverdue[0].dueAt)) : 0
  const nextCourse = next ? courseMap.get(next.m.courseId) : undefined

  const TaskGroup = ({ label, items, tone }: { label: string; items: Task[]; tone?: 'bad' }): ReactNode =>
    items.length ? (
      <div className="mb-5">
        <div className={cx('mb-0.5 text-meta font-medium', tone === 'bad' ? 'text-bad' : 'text-fg-3')}>
          {label} <span className="font-normal tabular">{items.length}</span>
        </div>
        {items.map((x) => (
          <TaskRow key={x.id} task={x} course={x.courseId ? courseMap.get(x.courseId) : undefined} onOpen={setOpen} now={now} />
        ))}
      </div>
    ) : null

  return (
    <Page
      title={greeting}
      serif
      meta={
        <>
          {fullDate(now)}
          {term?.quarter ? ` · ${term.year.replace('-', '–')} Q${term.quarter}` : ''}
        </>
      }
    >
      <StatRow className="mb-8 border-y border-line py-4">
        <StatTile label={t('today.ytdGpa')} value={fmtGpa(summary?.year.weighted)} sub={`/ ${fmtGpa(summary?.year.unweighted)}`} onClick={() => go({ page: 'grades' })} />
        <StatTile label={t('today.statOpen')} value={openTasks.length} sub={t('today.dueTodayN', { count: dueToday })} onClick={() => go({ page: 'planner' })} />
        <StatTile
          label={t('today.statOverdue')}
          value={groups.allOverdue.length}
          tone={groups.allOverdue.length ? 'bad' : 'neutral'}
          sub={groups.allOverdue.length ? t('today.oldestOverdue', { count: oldest }) : t('today.noneOverdue')}
        />
        <StatTile
          label={t('today.nextClass')}
          value={next ? next.m.start : '—'}
          sub={next ? (next.day ? weekdayShort(next.day) : next.inMin !== null ? t('today.inMinutes', { count: next.inMin }) : undefined) : undefined}
        >
          {next && nextCourse && (
            <div className="mt-1 flex min-w-0 items-center gap-1.5 text-meta text-fg-2">
              <CourseDot color={nextCourse.color} className="h-1.5 w-1.5" />
              <span className="truncate">{nextCourse.displayName}</span>
            </div>
          )}
        </StatTile>
      </StatRow>

      <Brief context={briefContext} tasks={taskMap} onOpen={setOpen} now={now} />

      <div className="grid grid-cols-[minmax(0,5fr)_minmax(0,6fr)] gap-14">
        <Schedule courses={courses ?? []} now={now} />
        <section>
          <SectionLabel
            icon={ListTodo}
            count={openTasks.length}
            action={
              <Button variant="ghost" size="sm" onClick={() => go({ page: 'planner' })}>
                {t('today.openPlanner')}
              </Button>
            }
          >
            {t('today.tasks')}
          </SectionLabel>
          <div className="mt-2 mb-4">
            <QuickAdd />
          </div>
          <TaskGroup label={t('today.overdue')} items={groups.overdue} tone="bad" />
          <TaskGroup label={t('today.dueToday')} items={groups.today} />
          <TaskGroup label={t('today.thisWeek')} items={groups.soon} />
          <TaskGroup label={t('today.later')} items={groups.later} />
          {groups.stale.length > 0 && (
            <button onClick={() => setShowStale(!showStale)} className="mb-2 text-meta text-fg-3 hover:text-fg-2">
              {t(showStale ? 'today.hideStale' : 'today.staleOverdue', { count: groups.stale.length })}
            </button>
          )}
          {showStale && <TaskGroup label={t('today.staleLabel')} items={groups.stale} tone="bad" />}
          {tasks && !openTasks.length && <p className="py-6 text-sm text-fg-3">{t('today.allDone')}</p>}
        </section>
      </div>

      <TaskPanel task={openTask ?? null} onClose={() => setOpen(null)} />
    </Page>
  )
}

