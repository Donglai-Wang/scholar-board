import { format } from 'date-fns'
import { CalendarCheck, CalendarClock, CalendarPlus, Check, ChevronRight, Plus, Sparkles, Trash2 } from 'lucide-react'
import { CountdownTag, InfoTip, Tag } from '../../components/kit'
import { KIND_ICON, KindTag } from './parts'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, cx, Dialog, Icon, Input, Select, Textarea, Tooltip } from '../../components/ui'
import { chatJson, errorText } from '../../lib/ai'
import { semesterOf, syncMilestoneTasks } from '../../lib/admissions'
import { roadmapMessages, roadmapSchema } from '../../lib/admissionsPrompts'
import { db, uid, type Milestone, type MilestoneKind } from '../../lib/db'
import { dayLabel } from '../../lib/dates'
import { useUI } from '../../lib/store'
import type { AdmissionsData } from './useAdmissions'

const KINDS: MilestoneKind[] = ['test', 'course', 'activity', 'competition', 'summer', 'essay', 'recommendation', 'application', 'other']

async function toggle(m: Milestone): Promise<void> {
  await db.milestones.update(m.id, { done: !m.done })
  if (m.taskId) await db.tasks.update(m.taskId, { done: !m.done, doneAt: m.done ? undefined : Date.now() })
}

async function remove(m: Milestone): Promise<void> {
  if (m.taskId) await db.tasks.delete(m.taskId)
  await db.milestones.delete(m.id)
}

function MilestoneDialog({ open, onClose, schools }: { open: boolean; onClose: () => void; schools: AdmissionsData['schools'] }): ReactNode {
  const { t } = useTranslation()
  const [m, setM] = useState({ title: '', date: '', kind: 'other' as MilestoneKind, detail: '', schoolId: '' })
  const save = async (): Promise<void> => {
    await db.milestones.add({ id: uid(), title: m.title.trim(), date: m.date, kind: m.kind, detail: m.detail.trim(), schoolId: m.schoolId || null, done: false, inPlanner: true, source: 'manual', createdAt: Date.now() })
    await syncMilestoneTasks()
    setM({ title: '', date: '', kind: 'other', detail: '', schoolId: '' })
    onClose()
  }
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('adm.addMilestone')}
      width={480}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" onClick={save} disabled={!m.title.trim() || !m.date}>
            {t('common.add')}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Input autoFocus value={m.title} onChange={(e) => setM({ ...m, title: e.target.value })} placeholder={t('adm.milestoneTitle')} />
        <div className="grid grid-cols-2 gap-2">
          <Input type="date" value={m.date} onChange={(e) => setM({ ...m, date: e.target.value })} />
          <Select value={m.kind} onChange={(e) => setM({ ...m, kind: e.target.value as MilestoneKind })}>
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`adm.kind.${k}`)}
              </option>
            ))}
          </Select>
        </div>
        <Select value={m.schoolId} onChange={(e) => setM({ ...m, schoolId: e.target.value })}>
          <option value="">{t('adm.noSchool')}</option>
          {schools.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
        <Textarea rows={3} value={m.detail} onChange={(e) => setM({ ...m, detail: e.target.value })} placeholder={t('adm.milestoneDetail')} />
      </div>
    </Dialog>
  )
}

/** Finds the school a milestone refers to, tolerating short names ("UCLA", "Michigan"). */
function matchSchool(name: string | null, schools: AdmissionsData['schools']): string | null {
  if (!name) return null
  const n = name.toLowerCase()
  const hit =
    schools.find((s) => s.name.toLowerCase() === n) ??
    schools.find((s) => s.name.toLowerCase().includes(n) || n.includes(s.name.toLowerCase())) ??
    schools.find((s) => (s.info?.officialName ?? '').toLowerCase().includes(n))
  return hit?.id ?? null
}

/** One line per milestone on the timeline; details expand on click. The node doubles as the done checkbox. */
function MilestoneRow({ m, school }: { m: Milestone; school: string | null }): ReactNode {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const app = m.kind === 'application'
  return (
    <div className="group">
      <div onClick={() => setOpen(!open)} className="relative flex min-h-9 items-center gap-3 rounded-md py-1 pr-2 pl-10 hover:bg-hover">
        <button
          onClick={(e) => {
            e.stopPropagation()
            toggle(m)
          }}
          aria-label={m.title}
          className={cx(
            'absolute top-1/2 left-[7px] flex h-[19px] w-[19px] -translate-y-1/2 items-center justify-center rounded-full border bg-bg transition-colors',
            m.done ? 'border-fg-3 bg-fg-3 text-bg' : app ? 'border-accent text-accent' : 'border-line-strong text-fg-3 hover:border-fg-2'
          )}
        >
          <Icon icon={m.done ? Check : KIND_ICON[m.kind]} size={11} />
        </button>
        <span className="w-28 shrink-0 text-sm text-fg-3 tabular">{dayLabel(m.date)}</span>
        <span className={cx('min-w-0 flex-1 truncate text-sm', m.done ? 'text-fg-3 line-through' : app ? 'font-medium text-fg' : 'text-fg')}>{m.title}</span>
        <span className="flex shrink-0 items-center gap-1.5">
          {school && <Tag className="max-w-[180px] truncate">{school}</Tag>}
          <KindTag kind={m.kind} />
          {app && !m.done && <CountdownTag date={m.date} />}
          {m.taskId ? (
            <Tooltip label={t('adm.inPlanner')}>
              <span className="text-fg-3">
                <Icon icon={CalendarCheck} size={14} />
              </span>
            </Tooltip>
          ) : m.inPlanner ? (
            <Tooltip label={t('adm.willAddToPlanner')}>
              <span className="text-fg-3">
                <Icon icon={CalendarClock} size={14} />
              </span>
            </Tooltip>
          ) : (
            <span className="w-[14px]" />
          )}
        </span>
        <Icon icon={ChevronRight} size={14} className={cx('shrink-0 text-fg-3 transition-transform', open && 'rotate-90')} />
      </div>
      {open && (
        <div className="anim-pop ml-[164px] pr-2 pb-3">
          {m.detail && <p className="selectable text-sm leading-relaxed text-fg-2">{m.detail}</p>}
          <div className="mt-2 flex gap-2">
            {!m.inPlanner && !m.done && (
              <Button
                size="sm"
                icon={CalendarPlus}
                onClick={async () => {
                  await db.milestones.update(m.id, { inPlanner: true })
                  await syncMilestoneTasks()
                }}
              >
                {t('adm.addToPlanner')}
              </Button>
            )}
            <Button size="sm" variant="danger" icon={Trash2} onClick={() => remove(m)}>
              {t('common.delete')}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

export async function generateRoadmap(d: AdmissionsData): Promise<number> {
  const done = d.milestones.filter((m) => m.done).map((m) => `${m.date} ${m.title}`)
  const r = await chatJson(roadmapMessages({ summary: d.summary, schools: d.schools, done, gradYear: d.profile.gradYear }), roadmapSchema, 0.4)
  const today = new Date().toISOString().slice(0, 10)
  const fresh: Milestone[] = r.milestones
    .filter((m) => /^\d{4}-\d{2}-\d{2}$/.test(m.date) && m.date >= today)
    .map((m) => ({ id: uid(), title: m.title, date: m.date, kind: m.kind, detail: m.detail, schoolId: matchSchool(m.school, d.schools), done: false, inPlanner: false, source: 'ai' as const, createdAt: Date.now() }))
  // Replace unfinished AI/demo milestones; keep finished ones and anything the student added.
  const stale = d.milestones.filter((m) => !m.done && m.source !== 'manual')
  for (const m of stale) if (m.taskId) await db.tasks.delete(m.taskId)
  await db.milestones.bulkDelete(stale.map((m) => m.id))
  await db.milestones.bulkAdd(fresh)
  return fresh.length
}

export function Roadmap({ d }: { d: AdmissionsData }): ReactNode {
  const { t } = useTranslation()
  const { notify } = useUI()
  const [busy, setBusy] = useState(false)
  const [adding, setAdding] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const today = format(new Date(), 'yyyy-MM-dd')
  const schoolName = (id: string | null): string | null => (id ? d.schools.find((s) => s.id === id)?.name ?? null : null)

  const groups = new Map<string, { label: string; items: Milestone[] }>()
  for (const m of d.milestones) {
    const s = semesterOf(m.date, d.profile.gradYear)
    const label =
      s.grade > 12 ? t('adm.afterGrad') : t(`adm.term.${s.term}`, { grade: s.grade, year: s.term === 'summer' ? s.year : s.term === 'fall' ? `${s.year - 1}–${String(s.year).slice(2)}` : s.year })
    const g = groups.get(s.key) ?? { label, items: [] }
    g.items.push(m)
    groups.set(s.key, g)
  }
  const sorted = [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]))

  const run = async (): Promise<void> => {
    setConfirm(false)
    setBusy(true)
    try {
      const n = await generateRoadmap(d)
      notify(t('adm.roadmapDone', { count: n }))
    } catch (e) {
      notify(errorText(e), 'error')
    } finally {
      setBusy(false)
    }
  }

  const addAll = async (): Promise<void> => {
    for (const m of d.milestones) if (!m.done && !m.inPlanner) await db.milestones.update(m.id, { inPlanner: true })
    await syncMilestoneTasks()
    notify(t('adm.addedToPlanner'))
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-4">
        <p className="flex items-center gap-2 text-sm text-fg-2">
          {d.milestones.length ? t('adm.roadmapLine', { count: d.milestones.length, done: d.milestones.filter((m) => m.done).length }) : t('adm.roadmapEmpty')}
          <InfoTip text={t('adm.roadmapNote')} />
        </p>
        <div className="flex gap-2">
          <Button icon={Plus} onClick={() => setAdding(true)}>
            {t('adm.addMilestone')}
          </Button>
          {d.milestones.some((m) => !m.done && !m.inPlanner) && (
            <Button icon={CalendarPlus} onClick={addAll}>
              {t('adm.addAllToPlanner')}
            </Button>
          )}
          <Button variant="primary" icon={Sparkles} loading={busy} onClick={() => (d.milestones.some((m) => m.source !== 'manual' && !m.done) ? setConfirm(true) : run())}>
            {busy ? t('adm.planning') : d.milestones.length ? t('adm.replan') : t('adm.generateRoadmap')}
          </Button>
        </div>
      </div>

      {(() => {
        let markerShown = false
        return sorted.map(([key, g]) => (
          <section key={key} className="mb-5">
            <h3 className="mb-1 flex items-baseline gap-2 pl-10 text-sm font-medium text-fg">
              {g.label}
              <span className="font-normal text-fg-3 tabular">{g.items.length}</span>
            </h3>
            <div className="relative">
              <span className="absolute top-0 bottom-0 left-[16px] w-px bg-line" />
              {g.items.map((m) => {
                const marker = !markerShown && m.date >= today
                if (marker) markerShown = true
                return (
                  <div key={m.id}>
                    {marker && (
                      <div className="relative flex h-7 items-center pl-10">
                        <span className="absolute left-[12px] h-[9px] w-[9px] rounded-full bg-accent" />
                        <span className="absolute right-0 left-[24px] h-px bg-accent/40" />
                        <span className="relative bg-bg pr-2 text-meta font-medium text-accent">{t('adm.todayMarker', { date: dayLabel(today) })}</span>
                      </div>
                    )}
                    <MilestoneRow m={m} school={schoolName(m.schoolId)} />
                  </div>
                )
              })}
            </div>
          </section>
        ))
      })()}

      <MilestoneDialog open={adding} onClose={() => setAdding(false)} schools={d.schools} />
      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={t('adm.replanTitle')}
        width={420}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" onClick={run}>
              {t('adm.replan')}
            </Button>
          </>
        }
      >
        <p className="text-sm text-fg-2">{t('adm.replanBody')}</p>
      </Dialog>
    </div>
  )
}
