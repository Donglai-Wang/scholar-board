import { addDays, format, nextMonday } from 'date-fns'
import { useLiveQuery } from 'dexie-react-hooks'
import { ExternalLink, Landmark, Sparkles, Trash2, Wand2 } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { db, uid, type Course, type Task, type TaskType } from '../lib/db'
import { fromLocalInput, toLocalInput } from '../lib/dates'
import { DueTag, Tag } from './kit'
import { useCourseMap, useCurrentCourses } from '../lib/hooks'
import { useUI } from '../lib/store'
import { Field, SidePanel } from './Page'
import { Button, CourseDot, cx, Dialog, Icon, Input, Select, TaskCheck, Textarea, Tooltip } from './ui'

export const TASK_TYPES: TaskType[] = ['homework', 'quiz', 'test', 'project', 'reading', 'other']

export async function toggleTask(task: Task): Promise<void> {
  await db.tasks.update(task.id, { done: !task.done, doneAt: task.done ? undefined : Date.now() })
}

const SOURCE_ICON: Partial<Record<Task['source'], { icon: LucideIcon; key: string }>> = {
  capture: { icon: Wand2, key: 'tasks.fromCapture' },
  agent: { icon: Sparkles, key: 'tasks.fromAgent' },
  roadmap: { icon: Landmark, key: 'tasks.fromRoadmap' }
}

/** Title and course on the left; type and due tags on the right. Secondary facts become icons with tooltips. */
export function TaskRow({
  task,
  course,
  onOpen,
  showCourse = true,
  now = new Date()
}: {
  task: Task
  course?: Course
  onOpen?: (t: Task) => void
  showCourse?: boolean
  now?: Date
}): ReactNode {
  const { t } = useTranslation()
  const src = SOURCE_ICON[task.source]
  return (
    <div onClick={() => onOpen?.(task)} className="group -mx-2 flex min-h-10 items-center gap-3 rounded-md px-2 py-1.5 hover:bg-hover">
      <TaskCheck checked={task.done} onChange={() => toggleTask(task)} label={task.title} />
      <div className="min-w-0 flex-1">
        <div className={cx('flex items-center gap-1.5 text-sm leading-5', task.done ? 'text-fg-3 line-through decoration-fg-3/60' : 'text-fg')}>
          <span className="truncate">{task.title}</span>
          {src && (
            <Tooltip label={t(src.key)}>
              <span className="shrink-0 text-fg-3">
                <Icon icon={src.icon} size={12} />
              </span>
            </Tooltip>
          )}
        </div>
        {showCourse && course && (
          <div className="mt-0.5 flex items-center gap-1.5 text-meta text-fg-3">
            <CourseDot color={course.color} className="h-1.5 w-1.5" />
            <span className="truncate">{course.displayName}</span>
          </div>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {!task.done && (task.type === 'test' || task.type === 'quiz') && <Tag tone="info">{t(`taskType.${task.type}`)}</Tag>}
        <DueTag iso={task.dueAt} done={task.done} now={now} />
        {!task.dueAt && !task.done && <span className="text-meta text-fg-3">{t('due.none')}</span>}
      </div>
    </div>
  )
}

/** One-click due dates: today, tomorrow, next Monday (all 23:59). */
function QuickDue({ onPick }: { onPick: (localValue: string) => void }): ReactNode {
  const { t } = useTranslation()
  const at = (d: Date): string => `${format(d, 'yyyy-MM-dd')}T23:59`
  const now = new Date()
  const opts = [
    { key: 'due.today', d: now },
    { key: 'due.tomorrow', d: addDays(now, 1) },
    { key: 'tasks.nextMonday', d: nextMonday(now) }
  ]
  return (
    <div className="flex gap-1">
      {opts.map((o) => (
        <button key={o.key} type="button" onClick={() => onPick(at(o.d))} className="rounded-sm bg-hover px-1.5 py-0.5 text-meta text-fg-2 hover:bg-active hover:text-fg">
          {t(o.key)}
        </button>
      ))}
    </div>
  )
}

export function TaskPanel({ task, onClose }: { task: Task | null; onClose: () => void }): ReactNode {
  const { t } = useTranslation()
  const courses = useCurrentCourses() ?? []
  const courseMap = useCourseMap()
  const [draft, setDraft] = useState<Task | null>(task)
  const assignmentUrl = useLiveQuery(async () => (task?.assignmentId ? (await db.assignments.get(task.assignmentId))?.url : undefined), [task?.assignmentId])
  useEffect(() => setDraft(task), [task])
  if (!task || !draft) return <SidePanel open={false} onClose={onClose} title="">{null}</SidePanel>

  const save = (patch: Partial<Task>): void => {
    setDraft({ ...draft, ...patch })
    db.tasks.update(task.id, patch)
  }
  const course = draft.courseId ? courseMap.get(draft.courseId) : undefined

  return (
    <SidePanel
      open
      onClose={onClose}
      title={t('tasks.detail')}
      meta={t(`tasks.source.${task.source}`)}
      actions={
        <Button
          variant="danger"
          size="sm"
          icon={Trash2}
          onClick={async () => {
            await db.tasks.delete(task.id)
            onClose()
          }}
        >
          {t('common.delete')}
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <div className="pt-2">
            <TaskCheck checked={draft.done} onChange={() => save({ done: !draft.done, doneAt: draft.done ? undefined : Date.now() })} label={draft.title} />
          </div>
          <Textarea
            rows={2}
            value={draft.title}
            onChange={(e) => save({ title: e.target.value })}
            className="border-transparent bg-transparent px-0 text-base font-medium focus:border-transparent"
          />
        </div>
        <div className="divide-y divide-line border-y border-line">
          <Field label={t('tasks.course')}>
            <Select value={draft.courseId ?? ''} onChange={(e) => save({ courseId: e.target.value || null })} className="w-52">
              <option value="">{t('tasks.noCourse')}</option>
              {course && !courses.some((c) => c.id === course.id) && <option value={course.id}>{course.displayName}</option>}
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.displayName}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('tasks.due')}>
            <div className="flex flex-col items-end gap-1.5 py-1">
              <Input type="datetime-local" value={toLocalInput(draft.dueAt)} onChange={(e) => save({ dueAt: fromLocalInput(e.target.value) })} className="w-52" />
              <QuickDue onPick={(v) => save({ dueAt: fromLocalInput(v) })} />
            </div>
          </Field>
          <Field label={t('tasks.type')}>
            <Select value={draft.type} onChange={(e) => save({ type: e.target.value as TaskType })} className="w-52">
              {TASK_TYPES.map((k) => (
                <option key={k} value={k}>
                  {t(`taskType.${k}`)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div>
          <div className="mb-1.5 text-meta text-fg-3">{t('tasks.note')}</div>
          <Textarea rows={5} value={draft.note ?? ''} placeholder={t('tasks.notePlaceholder')} onChange={(e) => save({ note: e.target.value })} />
        </div>
        {assignmentUrl && (
          <Button variant="secondary" size="sm" icon={ExternalLink} onClick={() => window.api.app.openExternal(assignmentUrl)}>
            {t('tasks.openInCanvas')}
          </Button>
        )}
      </div>
    </SidePanel>
  )
}

export function NewTaskDialog(): ReactNode {
  const { t } = useTranslation()
  const { newTask, closeNewTask, notify } = useUI()
  const courses = useCurrentCourses() ?? []
  const [title, setTitle] = useState('')
  const [courseId, setCourseId] = useState('')
  const [due, setDue] = useState('')
  const [type, setType] = useState<TaskType>('homework')

  useEffect(() => {
    if (newTask.open) {
      setTitle('')
      setCourseId(newTask.courseId ?? '')
      setDue(newTask.due ?? '')
      setType('homework')
    }
  }, [newTask])

  const submit = async (): Promise<void> => {
    if (!title.trim()) return
    await db.tasks.add({
      id: uid(),
      title: title.trim(),
      courseId: courseId || null,
      dueAt: fromLocalInput(due),
      type,
      done: false,
      source: 'manual',
      createdAt: Date.now()
    })
    closeNewTask()
    notify(t('tasks.added', { title: title.trim() }))
  }

  return (
    <Dialog
      open={newTask.open}
      onClose={closeNewTask}
      title={t('actions.newTask')}
      width={480}
      footer={
        <>
          <Button variant="ghost" onClick={closeNewTask}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" onClick={submit} disabled={!title.trim()}>
            {t('common.add')}
          </Button>
        </>
      }
    >
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <Input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('tasks.titlePlaceholder')} />
        <div className="grid grid-cols-2 gap-2">
          <Select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            <option value="">{t('tasks.noCourse')}</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.displayName}
              </option>
            ))}
          </Select>
          <Select value={type} onChange={(e) => setType(e.target.value as TaskType)}>
            {TASK_TYPES.map((k) => (
              <option key={k} value={k}>
                {t(`taskType.${k}`)}
              </option>
            ))}
          </Select>
        </div>
        <Input type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} />
        <QuickDue onPick={setDue} />
        <button type="submit" className="hidden" />
      </form>
    </Dialog>
  )
}
