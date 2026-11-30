import { useLiveQuery } from 'dexie-react-hooks'
import { EyeOff, Plus, TrendingUp } from 'lucide-react'
import { InfoTip } from '../../components/kit'
import { useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { LineChart, Sparkline } from '../../components/charts'
import { Page, SidePanel } from '../../components/Page'
import { Button, CourseDot, cx, Dialog, Input, Select, SectionLabel, Tabs } from '../../components/ui'
import { db, uid, type Course, type CourseLevel, type ExamPart } from '../../lib/db'
import { fmtGpa, fmtPct, gpa, letterFor, pointsFor, YEAR_PARTS, yearRows, defaultCredits } from '../../lib/grading'
import { sortCourses, useAllCourses, useGpaSummary, useKV, usePercentages, useTerm } from '../../lib/hooks'
import { useUI } from '../../lib/store'
import { parseSlots } from '../../lib/timetable'
import { relativeTime } from '../../lib/dates'
import { CourseGradeDetail, CourseSettings, GradeHeadline } from './CourseGrade'

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }): ReactNode {
  return (
    <div className="min-w-[150px]">
      <div className="text-meta text-fg-3">{label}</div>
      <div className="mt-1 flex items-baseline gap-2">
        <span className="text-stat font-semibold tracking-tight tabular">{value}</span>
        {sub && <span className="text-sm text-fg-3">{sub}</span>}
      </div>
    </div>
  )
}

function ExamCell({ year, baseName, part, value }: { year: string; baseName: string; part: ExamPart; value: number | null }): ReactNode {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const id = `${year}|${baseName}|${part}`
  const commit = async (): Promise<void> => {
    setEditing(false)
    const v = draft.trim()
    if (v === '') await db.exams.delete(id)
    else if (!isNaN(Number(v))) await db.exams.put({ id, year, baseName, part, pct: Math.max(0, Math.min(110, Number(v))) })
  }
  if (editing)
    return (
      <input
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) commit()
          if (e.key === 'Escape') setEditing(false)
        }}
        onClick={(e) => e.stopPropagation()}
        className="h-6 w-14 rounded-sm border border-accent bg-raised px-1 text-right text-sm tabular outline-none"
      />
    )
  return (
    <button
      onClick={(e) => {
        e.stopPropagation()
        setDraft(value === null ? '' : String(value))
        setEditing(true)
      }}
      className={cx('h-6 w-14 rounded-sm text-right tabular hover:bg-active', value === null && 'border border-dashed border-line-strong pr-2 text-fg-3 hover:border-fg-3')}
    >
      {value === null ? '+' : value.toFixed(1)}
    </button>
  )
}

function AddCourseDialog({ open, onClose, year, quarter }: { open: boolean; onClose: () => void; year: string; quarter: number }): ReactNode {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [level, setLevel] = useState<CourseLevel>('ap')
  const [slots, setSlots] = useState('')
  const [score, setScore] = useState('')
  const submit = async (): Promise<void> => {
    if (!name.trim()) return
    const count = await db.courses.count()
    const baseName = name.trim()
    await db.courses.add({
      id: `manual:${uid()}`,
      source: 'manual',
      name: `${baseName} ${slots}`.trim(),
      baseName,
      displayName: baseName,
      teacher: '',
      year: year || '2026-2027',
      quarter: quarter || 1,
      level,
      credits: defaultCredits(baseName, level),
      includeInGpa: true,
      hidden: false,
      color: count % 8,
      scorePct: score === '' ? null : Number(score),
      slots: parseSlots(slots.startsWith('P') ? slots : `P${slots}`),
      updatedAt: Date.now()
    })
    setName('')
    setSlots('')
    setScore('')
    onClose()
  }
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('grades.addCourse')}
      width={460}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" onClick={submit} disabled={!name.trim()}>
            {t('common.add')}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={t('grades.courseNamePlaceholder')} />
        <div className="grid grid-cols-2 gap-2">
          <Select value={level} onChange={(e) => setLevel(e.target.value as CourseLevel)}>
            {(['ap', 'honors', 'regular'] as CourseLevel[]).map((l) => (
              <option key={l} value={l}>
                {t(`level.${l}`)}
              </option>
            ))}
          </Select>
          <Input value={score} onChange={(e) => setScore(e.target.value)} placeholder={t('grades.scorePlaceholder')} type="number" />
        </div>
        <Input value={slots} onChange={(e) => setSlots(e.target.value)} placeholder={t('grades.slotsPlaceholder')} />
        <p className="text-meta text-fg-3">{t('grades.slotsHint')}</p>
      </div>
    </Dialog>
  )
}

export function GradesPage(): ReactNode {
  const { t } = useTranslation()
  const courses = useAllCourses()
  const term = useTerm()
  const pctOf = usePercentages()
  const summary = useGpaSummary()
  const exams = useLiveQuery(() => db.exams.toArray(), [])
  const mode = useKV<string>('mode', '')
  const lastSync = useKV<number | null>('lastSync', null)
  const { go } = useUI()
  const [view, setView] = useState<string>('year')
  const [openId, setOpenId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  const quarters = useMemo(
    () => [...new Set((courses ?? []).filter((c) => c.year === term?.year).map((c) => c.quarter))].filter(Boolean).sort(),
    [courses, term]
  )
  const yearCourses = (courses ?? []).filter((c) => c.year === term?.year)
  const quarterOf = view === 'year' ? null : Number(view.slice(1))
  const listCourses = sortCourses(yearCourses.filter((c) => c.quarter === quarterOf))
  const counted = listCourses.filter((c) => c.includeInGpa && !c.hidden)
  const excluded = (view === 'year' ? sortCourses(yearCourses.filter((c) => c.quarter === term?.quarter)) : listCourses).filter(
    (c) => !c.includeInGpa || c.hidden
  )

  const quarterGpa = useMemo(
    () => (pctOf ? gpa(counted.map((c) => ({ pct: pctOf(c), level: c.level, credits: c.credits }))) : null),
    [counted, pctOf]
  )
  const stats = view === 'year' ? summary?.year : quarterGpa

  // History: GPA per quarter across all years (for the trend chart).
  const trend = useMemo(() => {
    if (!courses || !pctOf) return []
    const keys = [...new Set(courses.filter((c) => c.quarter).map((c) => `${c.year}|${c.quarter}`))].sort()
    return keys.map((k) => {
      const [y, q] = k.split('|')
      const list = courses.filter((c) => c.year === y && c.quarter === Number(q) && c.includeInGpa && !c.hidden)
      const r = gpa(list.map((c) => ({ pct: pctOf(c), level: c.level, credits: c.credits })))
      return { label: `${y.slice(2, 4)}–${y.slice(7, 9)} Q${q}`, value: r.weighted }
    })
  }, [courses, pctOf])

  const usedParts = YEAR_PARTS.filter(
    (p) =>
      p.semester === 1 ||
      quarters.some((q) => q >= 3) ||
      (exams ?? []).some((e) => e.year === term?.year && e.part === p.exam)
  )

  const openCourse = openId ? courses?.find((c) => c.id === openId) : undefined
  const yrows = summary?.yearRows ?? []
  const pctFor = (c: Course): number | null => pctOf?.(c) ?? null

  const trendFor = (c: Course): (number | null)[] =>
    quarters.map((q) => {
      const x = yearCourses.find((y) => y.baseName === c.baseName && y.quarter === q)
      return x ? pctFor(x) : null
    })

  const th = 'h-9 text-left text-meta font-medium text-fg-3'

  return (
    <Page
      title={t('nav.grades')}
      meta={
        <>
          {term?.year ? `${term.year.replace('-', '–')} · ` : ''}
          {t('grades.metaCourses', { count: yearCourses.filter((c) => c.quarter === term?.quarter && !c.hidden).length })}
          {mode === 'canvas' && lastSync ? ` · ${t('sidebar.synced', { time: relativeTime(lastSync) })}` : ''}
          {mode === 'demo' ? ` · ${t('sidebar.demoData')}` : ''}
          <InfoTip text={t('grades.rulesNote')} className="ml-2 align-[-2px]" />
        </>
      }
      actions={
        mode === 'manual' ? (
          <Button icon={Plus} onClick={() => setAdding(true)}>
            {t('grades.addCourse')}
          </Button>
        ) : undefined
      }
      tabs={
        <Tabs
          value={view}
          onChange={setView}
          items={[{ value: 'year', label: t('grades.ytd') }, ...quarters.map((q) => ({ value: `q${q}`, label: `Q${q}` }))]}
        />
      }
    >
      <div className="mb-8 flex items-stretch gap-8">
        <Stat label={t('grades.weightedGpa')} value={fmtGpa(stats?.weighted)} />
        <span className="w-px bg-line" />
        <Stat label={t('grades.unweightedGpa')} value={fmtGpa(stats?.unweighted)} />
        <span className="w-px bg-line" />
        <Stat label={t('grades.credits')} value={stats ? String(stats.credits) : '—'} sub={stats ? t('grades.coursesCounted', { count: stats.count }) : undefined} />
      </div>

      {!courses?.length ? (
        <p className="py-10 text-center text-sm text-fg-3">{t('grades.empty')}</p>
      ) : view === 'year' ? (
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-line">
              <th className={th}>{t('grades.course')}</th>
              <th className={cx(th, 'w-14 text-right')}>{t('grades.creditsShort')}</th>
              {usedParts.map((p) => (
                <th key={p.key} className={cx(th, 'w-16 text-right')}>
                  <span title={t(`grades.part.${p.key.slice(0, 1)}`)}>{p.key}</span>
                  <span className="ml-1 font-normal opacity-70">{p.weight}%</span>
                </th>
              ))}
              <th className={cx(th, 'w-20 text-right')}>{t('grades.ytdShort')}</th>
              <th className={cx(th, 'w-14 text-right')}>{t('grades.letter')}</th>
              <th className={cx(th, 'w-14 text-right')}>{t('grades.points')}</th>
            </tr>
          </thead>
          <tbody>
            {yrows
              .slice()
              .sort((a, b) => sortCourses([a.course, b.course])[0] === a.course ? -1 : 1)
              .map((r) => (
                <tr key={r.baseName} onClick={() => setOpenId(r.course.id)} className="group border-b border-line hover:bg-hover">
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-2.5">
                      <CourseDot color={r.course.color} />
                      <span className="truncate font-medium">{r.course.displayName}</span>
                      {r.course.level !== 'regular' && <span className="text-meta text-fg-3">{t(`level.${r.course.level}`)}</span>}
                    </div>
                  </td>
                  <td className="text-right text-fg-2 tabular">{r.course.credits}</td>
                  {usedParts.map((p) => {
                    const part = r.parts.find((x) => x.key === p.key)!
                    return (
                      <td key={p.key} className="text-right tabular">
                        {p.exam ? (
                          <ExamCell year={term!.year} baseName={r.baseName} part={p.exam} value={part.pct} />
                        ) : (
                          <span className={part.pct === null ? 'text-fg-3' : ''}>{fmtPct(part.pct)}</span>
                        )}
                      </td>
                    )
                  })}
                  <td className="text-right font-medium tabular">{fmtPct(r.pct, 2)}</td>
                  <td className={cx('text-right font-medium', r.pct !== null && r.pct < 70 && 'text-bad')}>{r.pct === null ? '—' : letterFor(r.pct).letter}</td>
                  <td className="text-right text-fg-2 tabular">{r.pct === null ? '—' : pointsFor(r.pct, r.course.level, true).toFixed(1)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      ) : (
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-line">
              <th className={th}>{t('grades.course')}</th>
              <th className={cx(th, 'w-24')}>{t('grades.teacher')}</th>
              <th className={cx(th, 'w-14 text-right')}>{t('grades.creditsShort')}</th>
              <th className={cx(th, 'w-20 text-right')}>{t('grades.percent')}</th>
              <th className={cx(th, 'w-14 text-right')}>{t('grades.letter')}</th>
              <th className={cx(th, 'w-14 text-right')}>{t('grades.points')}</th>
              <th className={cx(th, 'w-24 pl-6')}>{t('grades.trend')}</th>
            </tr>
          </thead>
          <tbody>
            {counted.map((c) => {
              const p = pctFor(c)
              return (
                <tr key={c.id} onClick={() => setOpenId(c.id)} className="border-b border-line hover:bg-hover">
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-2.5">
                      <CourseDot color={c.color} />
                      <span className="truncate font-medium">{c.displayName}</span>
                      {c.level !== 'regular' && <span className="text-meta text-fg-3">{t(`level.${c.level}`)}</span>}
                    </div>
                  </td>
                  <td className="truncate text-fg-2">{c.teacher}</td>
                  <td className="text-right text-fg-2 tabular">{c.credits}</td>
                  <td className="text-right font-medium tabular">{fmtPct(p, 2)}</td>
                  <td className={cx('text-right font-medium', p !== null && p < 70 && 'text-bad')}>{p === null ? '—' : letterFor(p).letter}</td>
                  <td className="text-right text-fg-2 tabular">{p === null ? '—' : pointsFor(p, c.level, true).toFixed(1)}</td>
                  <td className="pl-6">
                    <Sparkline values={trendFor(c)} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}

      {excluded.length > 0 && (
        <section className="mt-8">
          <SectionLabel icon={EyeOff} count={excluded.length}>{t('grades.excluded')}</SectionLabel>
          {excluded.map((c) => (
            <button key={c.id} onClick={() => setOpenId(c.id)} className="-mx-2 flex w-[calc(100%+16px)] items-center gap-2.5 rounded-md px-2 py-2 text-left text-sm text-fg-2 hover:bg-hover">
              <CourseDot color={c.color} className="opacity-50" />
              <span className="flex-1 truncate">{c.name}</span>
              <span className="text-meta text-fg-3">{c.hidden ? t('grades.hiddenTag') : t('grades.notCountedTag')}</span>
            </button>
          ))}
        </section>
      )}

      {trend.filter((x) => x.value !== null).length >= 2 && (
        <section className="mt-10">
          <SectionLabel icon={TrendingUp}>{t('grades.history')}</SectionLabel>
          <div className="mt-2 max-w-[640px]">
            <LineChart points={trend} />
          </div>
        </section>
      )}


      <SidePanel
        open={!!openCourse}
        onClose={() => setOpenId(null)}
        title={openCourse?.displayName ?? ''}
        meta={openCourse ? [openCourse.teacher, openCourse.quarter ? `Q${openCourse.quarter}` : '', t(`level.${openCourse.level}`), t('grades.creditsN', { n: openCourse.credits })].filter(Boolean).join(' · ') : ''}
        actions={
          openCourse ? (
            <Button variant="ghost" size="sm" onClick={() => go({ page: 'course', id: openCourse.id })}>
              {t('grades.openCourse')}
            </Button>
          ) : undefined
        }
      >
        {openCourse && (
          <div className="space-y-7">
            <GradeHeadline pct={pctFor(openCourse)} level={openCourse.level} />
            <CourseGradeDetail course={openCourse} pct={pctFor(openCourse)} />
            <CourseSettings course={openCourse} />
          </div>
        )}
      </SidePanel>
      <AddCourseDialog open={adding} onClose={() => setAdding(false)} year={term?.year ?? ''} quarter={term?.quarter ?? 1} />
    </Page>
  )
}

export { yearRows }
