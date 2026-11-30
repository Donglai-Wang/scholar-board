import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Field } from '../../components/Page'
import { cx, Input, Select, Switch, SectionLabel } from '../../components/ui'
import { InfoTip, Tag } from '../../components/kit'
import { Crosshair, Layers, ListChecks, Settings2 } from 'lucide-react'
import { db, type Course, type CourseLevel } from '../../lib/db'
import { breakdown, fmtPct, letterFor, pointsFor, requiredAverage, SCALE } from '../../lib/grading'
import { parseSlots, slotsToText } from '../../lib/timetable'

export function useBreakdown(course: Course | undefined) {
  const data = useLiveQuery(async () => {
    if (!course) return null
    const [groups, assignments] = await Promise.all([
      db.groups.where('courseId').equals(course.id).toArray(),
      db.assignments.where('courseId').equals(course.id).toArray()
    ])
    return { groups, assignments }
  }, [course?.id])
  return useMemo(() => {
    if (!data) return null
    return { ...breakdown(data.groups, data.assignments), assignments: data.assignments, groups: data.groups }
  }, [data])
}

const levelLabel = (l: CourseLevel, t: (k: string) => string): string => t(`level.${l}`)

export function GradeHeadline({ pct, level }: { pct: number | null; level: CourseLevel }): ReactNode {
  const { t } = useTranslation()
  if (pct === null) return <p className="text-sm text-fg-3">{t('grades.noScore')}</p>
  const row = letterFor(pct)
  return (
    <div className="flex items-baseline gap-4">
      <span className="text-stat font-semibold tracking-tight tabular">{pct.toFixed(2)}%</span>
      <span className={cx('text-h2 font-semibold', row.min < 70 && 'text-bad')}>{row.letter}</span>
      <span className="text-sm text-fg-3 tabular">
        {t('grades.points')} {pointsFor(pct, level, true).toFixed(1)}
        {level !== 'regular' && <span> · {t('grades.unweightedShort')} {pointsFor(pct, level, false).toFixed(1)}</span>}
      </span>
    </div>
  )
}

/** Category breakdown, target calculator and graded items for one quarter course. */
export function CourseGradeDetail({ course, pct }: { course: Course; pct: number | null }): ReactNode {
  const { t } = useTranslation()
  const data = useBreakdown(course)
  const currentLetter = pct !== null ? letterFor(pct) : null
  const nextUp = currentLetter ? SCALE[Math.max(0, SCALE.indexOf(currentLetter) - 1)] : SCALE[1]
  const [target, setTarget] = useState<string>(nextUp.letter)
  const targetMin = SCALE.find((s) => s.letter === target)?.min ?? 93

  if (!data) return null
  const hasDetail = data.groups.length > 0
  const graded = data.assignments
    .filter((a) => a.score !== null)
    .sort((a, b) => (b.dueAt ?? '').localeCompare(a.dueAt ?? ''))

  return (
    <div className="space-y-7">
      {hasDetail ? (
        <section>
          <SectionLabel icon={Layers} action={<InfoTip text={t('grades.categoriesHint')} />}>
            {t('grades.categories')}
          </SectionLabel>
          <div className="mt-1 divide-y divide-line">
            {data.rows.map((r) => (
              <div key={r.group.id} className="grid grid-cols-[1fr_44px_64px_56px] items-center gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <div className="truncate">{r.group.name}</div>
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-active">
                    {r.pct !== null && <div className="h-full rounded-full bg-fg-3" style={{ width: `${Math.min(100, r.pct)}%` }} />}
                  </div>
                </div>
                <span className="text-right text-fg-3 tabular">{r.group.weight}%</span>
                <span className="text-right font-medium tabular">{r.pct === null ? <span className="font-normal text-fg-3">—</span> : `${r.pct.toFixed(1)}%`}</span>
                <span className="text-right text-meta text-fg-3 tabular">{r.contribution === null ? '' : `+${r.contribution.toFixed(1)}`}</span>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <p className="text-sm text-fg-3">{t('grades.noDetail')}</p>
      )}

      {hasDetail && (
        <section>
          <SectionLabel
            icon={Crosshair}
            action={
              <Select value={target} onChange={(e) => setTarget(e.target.value)} className="w-24">
                {SCALE.slice(0, -1).map((s) => (
                  <option key={s.letter} value={s.letter}>
                    {s.letter}
                  </option>
                ))}
              </Select>
            }
          >
            {t('grades.target')}
          </SectionLabel>
          <p className="mt-1 mb-3 text-sm text-fg-2">{t('grades.targetIntroShort', { letter: target, min: targetMin })}</p>
          <div className="space-y-3">
            {data.rows
              .filter((r) => r.group.weight > 0 && !/attend/i.test(r.group.name))
              .map((r) => {
                const need = requiredAverage(data.rows, r.group.id, targetMin)
                const done = need !== null && pct !== null && pct >= targetMin && (r.pct ?? 0) >= need
                const impossible = need !== null && need > 100
                const lo = 50
                const pos = (v: number): number => Math.max(0, Math.min(100, ((v - lo) / (100 - lo)) * 100))
                return (
                  <div key={r.group.id} className={cx('grid grid-cols-[120px_1fr_96px] items-center gap-3 text-sm', impossible && 'opacity-50')}>
                    <span className="truncate text-fg-2">{r.group.name.replace(/ Assessments?$/i, '')}</span>
                    <div className="relative h-2">
                      <div className="absolute inset-x-0 top-[3px] h-0.5 rounded-full bg-active" />
                      {r.pct !== null && (
                        <div className="absolute top-0 h-2 w-[3px] -translate-x-1/2 rounded-full bg-fg-3" style={{ left: `${pos(r.pct)}%` }} title={t('grades.currentAvg')} />
                      )}
                      {need !== null && !impossible && (
                        <div className="absolute -top-[3px] h-3.5 w-[3px] -translate-x-1/2 rounded-full bg-accent" style={{ left: `${pos(Math.max(lo, need))}%` }} title={t('grades.needed')} />
                      )}
                    </div>
                    <span className="text-right">
                      {need === null ? (
                        '—'
                      ) : done ? (
                        <Tag tone="ok">{t('grades.keepItUp')}</Tag>
                      ) : impossible ? (
                        <span className="text-meta text-fg-3">{t('grades.unreachableShort')}</span>
                      ) : (
                        <span className="font-medium tabular">≥ {Math.max(0, need).toFixed(1)}%</span>
                      )}
                    </span>
                  </div>
                )
              })}
          </div>
          <div className="mt-3 flex items-center gap-4 text-meta text-fg-3">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-[3px] rounded-full bg-fg-3" />
              {t('grades.currentAvg')}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-[3px] rounded-full bg-accent" />
              {t('grades.needed')}
            </span>
            <span className="ml-auto tabular">50% – 100%</span>
          </div>
        </section>
      )}

      {graded.length > 0 && (
        <section>
          <SectionLabel icon={ListChecks} count={graded.length}>{t('grades.gradedItemsTitle')}</SectionLabel>
          <div className="mt-1">
            {graded.slice(0, 30).map((a) => {
              const g = data.groups.find((x) => x.id === a.groupId)
              const p = a.pointsPossible > 0 ? ((a.score ?? 0) / a.pointsPossible) * 100 : null
              return (
                <div key={a.id} className="flex items-center gap-3 py-1.5 text-sm">
                  <span className="min-w-0 flex-1 truncate">{a.name}</span>
                  <span className="w-28 truncate text-right text-meta text-fg-3">{g?.name}</span>
                  <span className={cx('w-16 text-right tabular', p !== null && p < 70 && 'text-bad')}>
                    {a.score}/{a.pointsPossible}
                  </span>
                </div>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}

function SlotsField({ course }: { course: Course }): ReactNode {
  const { t } = useTranslation()
  const [text, setText] = useState(slotsToText(course.slots))
  const save = (): void => {
    const v = text.trim()
    const slots = v ? parseSlots(v.startsWith('P') ? v : `P${v}`) : []
    // Apply to every quarter of this course so the timetable stays consistent.
    db.courses.where('baseName').equals(course.baseName).modify({ slots })
    setText(slotsToText(slots))
  }
  return (
    <Field label={t('grades.slots')} hint={t('grades.slotsHint')}>
      <Input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && save()}
        placeholder="P4(M-W,F)"
        className="w-44"
      />
    </Field>
  )
}

/** Per-course settings: level, credits, GPA inclusion, visibility, color, manual score. */
export function CourseSettings({ course }: { course: Course }): ReactNode {
  const { t } = useTranslation()
  const set = (patch: Partial<Course>): Promise<number> => db.courses.update(course.id, patch)
  return (
    <section>
      <SectionLabel icon={Settings2}>{t('grades.courseSettings')}</SectionLabel>
      <div className="mt-1 divide-y divide-line">
        <Field label={t('grades.level')}>
          <Select value={course.level} onChange={(e) => set({ level: e.target.value as CourseLevel })} className="w-32">
            {(['regular', 'honors', 'ap'] as CourseLevel[]).map((l) => (
              <option key={l} value={l}>
                {levelLabel(l, t)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('grades.credits')}>
          <Input
            type="number"
            step={0.25}
            min={0}
            value={course.credits}
            onChange={(e) => set({ credits: Math.max(0, Number(e.target.value) || 0) })}
            className="w-32 text-right tabular"
          />
        </Field>
        {course.source === 'manual' && (
          <Field label={t('grades.manualScore')} hint={t('grades.manualScoreHint')}>
            <Input
              type="number"
              step={0.1}
              min={0}
              max={110}
              value={course.scorePct ?? ''}
              onChange={(e) => set({ scorePct: e.target.value === '' ? null : Number(e.target.value) })}
              className="w-32 text-right tabular"
            />
          </Field>
        )}
        <SlotsField course={course} />
        <Field label={t('grades.includeInGpa')}>
          <Switch checked={course.includeInGpa} onChange={(v) => set({ includeInGpa: v })} />
        </Field>
        <Field label={t('grades.hidden')} hint={t('grades.hiddenHint')}>
          <Switch checked={course.hidden} onChange={(v) => set({ hidden: v })} />
        </Field>
        <Field label={t('grades.color')}>
          <div className="flex gap-1.5">
            {Array.from({ length: 8 }, (_, i) => (
              <button
                key={i}
                aria-label={`color ${i}`}
                onClick={() => db.courses.where('baseName').equals(course.baseName).modify({ color: i })}
                className={cx('h-4 w-4 rounded-full ring-offset-2 ring-offset-raised', course.color === i && 'ring-1 ring-fg-2')}
                style={{ background: `var(--course-${i})` }}
              />
            ))}
          </div>
        </Field>
      </div>
    </section>
  )
}

export { fmtPct }
