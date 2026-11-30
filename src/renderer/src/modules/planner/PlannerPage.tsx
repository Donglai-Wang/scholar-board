import { addDays, addWeeks, differenceInMinutes, format, isSameDay, startOfDay, startOfWeek } from 'date-fns'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, ChevronRight, ClipboardPaste, Inbox, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Page, SidePanel } from '../../components/Page'
import { TaskPanel, TaskRow } from '../../components/tasks'
import { Button, courseTint, cx, IconButton, SectionLabel, Switch, Tooltip } from '../../components/ui'
import { monthDay, time, weekdayShort } from '../../lib/dates'
import { db, type StudyBlock, type Task } from '../../lib/db'
import { useCourseMap, useCurrentCourses } from '../../lib/hooks'
import { useUI } from '../../lib/store'
import { BELL, EVENING, LAST_PERIOD_BY_DAY, toMinutes } from '../../lib/timetable'
import { useNow } from '../../lib/useNow'

const PX_PER_MIN = 1.05

export function PlannerPage(): ReactNode {
  const { t } = useTranslation()
  const now = useNow()
  const { openCapture, openNewTask } = useUI()
  const courses = useCurrentCourses() ?? []
  const courseMap = useCourseMap()
  const [weekOffset, setWeekOffset] = useState(() => (new Date().getDay() % 6 === 0 ? 1 : 0))
  const [evening, setEvening] = useState(() => localStorage.getItem('sb.evening') === '1')
  const [openTaskId, setOpenTaskId] = useState<string | null>(null)
  const [openBlock, setOpenBlock] = useState<StudyBlock | null>(null)

  const monday = addWeeks(startOfWeek(now, { weekStartsOn: 1 }), weekOffset)
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  const weekEnd = addDays(monday, 7)

  const tasks = useLiveQuery(() => db.tasks.toArray(), [])
  const blocks = useLiveQuery(
    () => db.blocks.where('start').between(monday.toISOString(), weekEnd.toISOString()).toArray(),
    [monday.getTime()]
  )
  const openTask = useLiveQuery(async () => (openTaskId ? db.tasks.get(openTaskId) : undefined), [openTaskId])

  const lateBlocks = (blocks ?? []).some((b) => {
    const e = new Date(b.end)
    return e.getHours() * 60 + e.getMinutes() > toMinutes('17:10')
  })
  const showEvening = evening || lateBlocks
  const dayStart = toMinutes('07:50')
  const dayEnd = showEvening ? toMinutes('21:10') : toMinutes('17:10')
  const height = (dayEnd - dayStart) * PX_PER_MIN
  const y = (hhmmOrMin: string | number): number =>
    ((typeof hhmmOrMin === 'number' ? hhmmOrMin : toMinutes(hhmmOrMin)) - dayStart) * PX_PER_MIN

  const tasksByDay = useMemo(() => {
    const m = new Map<number, Task[]>()
    for (const x of tasks ?? []) {
      if (!x.dueAt) continue
      const d = new Date(x.dueAt)
      if (d < monday || d >= weekEnd) continue
      const k = Math.floor(differenceInMinutes(startOfDay(d), monday) / 1440)
      m.set(k, [...(m.get(k) ?? []), x].sort((a, b) => a.dueAt!.localeCompare(b.dueAt!)))
    }
    return m
  }, [tasks, monday.getTime()])

  const undated = (tasks ?? []).filter((x) => !x.dueAt && !x.done)
  const hours = Array.from({ length: Math.floor((dayEnd - dayStart) / 60) + 1 }, (_, i) => Math.ceil(dayStart / 60) + i).filter(
    (h) => h * 60 <= dayEnd
  )
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const cols = 'grid-cols-[52px_repeat(5,minmax(0,1fr))_repeat(2,minmax(0,0.62fr))]'
  const weekNo = format(monday, 'I')

  return (
    <Page
      title={t('nav.planner')}
      meta={`${monthDay(monday)} – ${monthDay(addDays(monday, 6))} · ${t('planner.week', { n: weekNo })}`}
      actions={
        <>
          <div className="mr-2 flex items-center gap-0.5">
            <IconButton icon={ChevronLeft} label={t('planner.prev')} onClick={() => setWeekOffset(weekOffset - 1)} />
            <Button variant="ghost" size="sm" onClick={() => setWeekOffset(0)} disabled={weekOffset === 0}>
              {t('planner.thisWeek')}
            </Button>
            <IconButton icon={ChevronRight} label={t('planner.next')} onClick={() => setWeekOffset(weekOffset + 1)} />
          </div>
          <Button icon={Plus} onClick={() => openNewTask()}>
            {t('actions.newTask')}
          </Button>
          <Button variant="primary" icon={ClipboardPaste} onClick={() => openCapture()}>
            {t('actions.capture')}
          </Button>
        </>
      }
    >
      <div className="rounded-md border border-line">
        {/* Day headers */}
        <div className={cx('grid border-b border-line', cols)}>
          <div />
          {days.map((d, i) => {
            const today = isSameDay(d, now)
            return (
              <div key={i} className={cx('flex items-baseline gap-1.5 overflow-hidden border-l border-line px-2.5 py-2 whitespace-nowrap', i > 4 && 'bg-sunken')}>
                <span className={cx('text-meta', today ? 'font-medium text-accent' : 'text-fg-3')}>{weekdayShort(d)}</span>
                <span className={cx('text-sm tabular', today ? 'font-semibold text-accent' : 'text-fg-2')}>{format(d, 'd')}</span>
              </div>
            )
          })}
        </div>

        {/* Deadlines lane */}
        <div className={cx('grid border-b border-line', cols)}>
          <div className="px-2 py-2 text-right text-[11px] leading-4 text-fg-3">{t('planner.due')}</div>
          {days.map((_, i) => {
            const list = tasksByDay.get(i) ?? []
            return (
              <div
                key={i}
                onClick={() => openNewTask(undefined, `${format(days[i], 'yyyy-MM-dd')}T23:59`)}
                title={t('planner.addOnDay')}
                className={cx('group/lane relative min-h-[44px] cursor-copy space-y-1 border-l border-line p-1.5', i > 4 && 'bg-sunken')}
              >
                {list.slice(0, 4).map((x) => {
                  const c = x.courseId ? courseMap.get(x.courseId) : undefined
                  const overdue = !x.done && new Date(x.dueAt!) < now
                  return (
                    <Tooltip key={x.id} label={`${x.title} · ${time(new Date(x.dueAt!))}`} side="top">
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          setOpenTaskId(x.id)
                        }}
                        className={cx(
                          'flex h-6 w-full items-center gap-1.5 rounded-sm border border-line bg-raised px-1.5 text-left text-meta hover:border-line-strong',
                          x.done && 'text-fg-3 line-through',
                          overdue && 'text-bad'
                        )}
                      >
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: c ? `var(--course-${c.color})` : 'var(--text-3)' }} />
                        <span className="truncate">{x.title}</span>
                      </button>
                    </Tooltip>
                  )
                })}
                {list.length > 4 && <div className="px-1 text-[11px] text-fg-3">+{list.length - 4}</div>}
                {!list.length && <span className="absolute inset-0 hidden items-center justify-center text-fg-3 group-hover/lane:flex">+</span>}
              </div>
            )
          })}
        </div>

        {/* Time grid */}
        <div className={cx('relative grid', cols)} style={{ height }}>
          {/* gutter */}
          <div className="relative">
            {hours.map((h) => (
              <span key={h} className="absolute right-2 -translate-y-1/2 text-[11px] text-fg-3 tabular" style={{ top: y(h * 60) }}>
                {String(h).padStart(2, '0')}:00
              </span>
            ))}
          </div>
          {days.map((d, i) => {
            const isWeekday = i <= 4
            const last = isWeekday ? LAST_PERIOD_BY_DAY[i] : 0
            const dayBlocks = (blocks ?? []).filter((b) => isSameDay(new Date(b.start), d))
            return (
              <div key={i} className={cx('relative border-l border-line', !isWeekday && 'bg-sunken')}>
                {hours.map((h) => (
                  <div key={h} className="absolute right-0 left-0 border-t border-line/60" style={{ top: y(h * 60) }} />
                ))}
                {isWeekday &&
                  BELL.filter((b) => b.period <= last).map((b) => {
                    const top = y(b.start)
                    const h = (toMinutes(b.end) - toMinutes(b.start)) * PX_PER_MIN
                    if (b.kind !== 'class') {
                      return (
                        <div key={b.period} className="absolute right-0 left-0 flex items-center justify-center bg-sunken text-[11px] text-fg-3" style={{ top, height: h }}>
                          {t(b.kind === 'lunch' ? 'schedule.lunch' : 'schedule.rest')}
                        </div>
                      )
                    }
                    const c = courses.find((x) => x.slots.some((s) => s.day === i && s.period === b.period))
                    if (!c) return null
                    return (
                      <div
                        key={b.period}
                        className="absolute right-1 left-1 overflow-hidden rounded-sm border-l-2 px-1.5 py-1"
                        style={{ top: top + 1, height: h - 2, background: courseTint(c.color), borderColor: `var(--course-${c.color})` }}
                      >
                        <div className="truncate text-meta font-medium text-fg">{c.displayName}</div>
                        <div className="truncate text-[11px] text-fg-2 tabular">
                          P{b.period} · {b.start}
                        </div>
                      </div>
                    )
                  })}
                {isWeekday &&
                  showEvening &&
                  EVENING.map((e, k) => (
                    <div key={k} className="absolute right-1 left-1 rounded-sm border border-dashed border-line px-1.5 py-1 text-[11px] text-fg-3" style={{ top: y(e.start) + 1, height: (toMinutes(e.end) - toMinutes(e.start)) * PX_PER_MIN - 2 }}>
                      {t('schedule.evening', { n: k + 1 })}
                    </div>
                  ))}
                {dayBlocks.map((b) => {
                  const s = new Date(b.start)
                  const e = new Date(b.end)
                  const sm = s.getHours() * 60 + s.getMinutes()
                  const em = e.getHours() * 60 + e.getMinutes()
                  if (em <= dayStart || sm >= dayEnd) return null
                  const c = b.courseId ? courseMap.get(b.courseId) : undefined
                  return (
                    <button
                      key={b.id}
                      onClick={() => setOpenBlock(b)}
                      className="absolute right-1 left-1 z-[1] overflow-hidden rounded-sm border border-dashed border-fg-3 bg-raised px-1.5 py-1 text-left hover:border-fg-2"
                      style={{ top: y(Math.max(sm, dayStart)) + 1, height: Math.max(22, (Math.min(em, dayEnd) - Math.max(sm, dayStart)) * PX_PER_MIN - 2) }}
                    >
                      <div className="flex items-center gap-1 truncate text-meta font-medium text-fg">
                        {c && <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: `var(--course-${c.color})` }} />}
                        <span className="truncate">{b.title}</span>
                      </div>
                      <div className="text-[11px] text-fg-3 tabular">
                        {time(s)}–{time(e)}
                      </div>
                    </button>
                  )
                })}
                {isSameDay(d, now) && nowMin >= dayStart && nowMin <= dayEnd && (
                  <div className="absolute right-0 left-0 z-[2] h-px bg-accent" style={{ top: y(nowMin) }}>
                    <span className="absolute -top-[3px] -left-[3px] h-[7px] w-[7px] rounded-full bg-accent" />
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-end gap-2 text-meta text-fg-3">
        {t('planner.showEvening')}
        <Switch
          checked={evening}
          onChange={(v) => {
            setEvening(v)
            localStorage.setItem('sb.evening', v ? '1' : '0')
          }}
        />
      </div>

      {undated.length > 0 && (
        <section className="mt-8 max-w-[560px]">
          <SectionLabel icon={Inbox} count={undated.length}>{t('planner.undatedTitle')}</SectionLabel>
          {undated.map((x) => (
            <TaskRow key={x.id} task={x} course={x.courseId ? courseMap.get(x.courseId) : undefined} onOpen={(task) => setOpenTaskId(task.id)} />
          ))}
        </section>
      )}

      <TaskPanel task={openTask ?? null} onClose={() => setOpenTaskId(null)} />
      <SidePanel
        open={!!openBlock}
        onClose={() => setOpenBlock(null)}
        title={openBlock?.title ?? ''}
        meta={openBlock ? `${monthDay(new Date(openBlock.start))} ${time(new Date(openBlock.start))}–${time(new Date(openBlock.end))}` : ''}
        actions={
          <Button
            variant="danger"
            size="sm"
            icon={Trash2}
            onClick={async () => {
              if (openBlock) await db.blocks.delete(openBlock.id)
              setOpenBlock(null)
            }}
          >
            {t('common.delete')}
          </Button>
        }
      >
        <p className="text-sm text-fg-2">{openBlock?.source === 'agent' ? t('planner.blockFromAgent') : t('planner.blockManual')}</p>
      </SidePanel>
    </Page>
  )
}
