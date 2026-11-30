import { ArrowDown, ArrowUp, Award, BookOpen, ClipboardCheck, Copy, FileText, GraduationCap, Lightbulb, Plus, Sparkles, Trash2, UserRound, Users, X } from 'lucide-react'
import { Dots, Insight, Progress, Tag } from '../../components/kit'
import { readStored } from '../../lib/structured'
import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Sparkline } from '../../components/charts'
import { Markdown } from '../../components/Markdown'
import { Field } from '../../components/Page'
import { Button, cx, Dialog, Icon, IconButton, Input, SectionLabel, Select, Switch } from '../../components/ui'
import { chatJson, errorText, stream } from '../../lib/ai'
import { rebandAll, saveProfile } from '../../lib/admissions'
import { ACTIVITY_TYPES, AP_CATALOG, AP_GROUPS, LIMITS, TESTS, testDef } from '../../lib/admissionsData'
import { activityReviewMessages, activityReviewSchema, apAdviceMessages } from '../../lib/admissionsPrompts'
import { db, getKV, setKV, uid, type Activity, type AdmissionsProfile, type Honor, type HonorLevel, type TestScore, type TestType } from '../../lib/db'
import { dayLabel } from '../../lib/dates'
import { fmtGpa, letterFor } from '../../lib/grading'
import { useCurrentCourses, usePercentages } from '../../lib/hooks'
import { useUI } from '../../lib/store'
import type { AdmissionsData } from './useAdmissions'

const apName = (en: string, lang: string): string => {
  const hit = AP_CATALOG.find((a) => a.en === en)
  return lang === 'en' || !hit ? en : `${en.replace(/^AP /, 'AP ')} · ${hit.zh}`
}

/** Streams an AI answer into a dialog; the result is cached under `cacheKey`. */
function AiDialog({ open, onClose, title, cacheKey, run }: { open: boolean; onClose: () => void; title: string; cacheKey: string; run: (onText: (t: string) => void) => Promise<string> }): ReactNode {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const go = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    setText('')
    try {
      const final = await run(setText)
      setText(final)
      await setKV(cacheKey, final)
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    if (!open) return
    getKV<string | null>(cacheKey, null).then((v) => (v ? setText(v) : go()))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      width={720}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.close')}
          </Button>
          <Button icon={Sparkles} onClick={go} loading={busy}>
            {t('adm.regenerate')}
          </Button>
        </>
      }
    >
      {error ? <p className="text-sm text-bad">{error}</p> : text ? <Markdown text={text} /> : <p className="anim-pulse text-sm text-fg-3">{t('ai.thinking')}</p>}
    </Dialog>
  )
}

// ---------- Tests ----------

function TestDialog({ open, onClose, initial, defaultType }: { open: boolean; onClose: () => void; initial: TestScore | null; defaultType: TestType }): ReactNode {
  const { t } = useTranslation()
  const [draft, setDraft] = useState<TestScore>(() => initial ?? blank(defaultType))
  function blank(type: TestType): TestScore {
    return { id: uid(), type, status: 'taken', date: null, total: null, sections: {}, createdAt: Date.now() }
  }
  useEffect(() => {
    if (open) setDraft(initial ?? blank(defaultType))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial, defaultType])
  const def = testDef(draft.type)
  const sum = def.sections.length ? def.sections.reduce((s, x) => s + (draft.sections[x.key] ?? 0), 0) : null
  const setSection = (k: string, v: string): void => {
    const sections = { ...draft.sections }
    if (v === '') delete sections[k]
    else sections[k] = Number(v)
    const filled = def.sections.every((x) => sections[x.key] !== undefined)
    let total = draft.total
    if (filled && (draft.type === 'TOEFL' || draft.type === 'SAT')) total = def.sections.reduce((s, x) => s + sections[x.key], 0)
    if (filled && draft.type === 'ACT') total = Math.round(def.sections.reduce((s, x) => s + sections[x.key], 0) / def.sections.length)
    if (filled && draft.type === 'IELTS') total = Math.round((def.sections.reduce((s, x) => s + sections[x.key], 0) / 4) * 2) / 2
    setDraft({ ...draft, sections, total })
  }
  const save = async (): Promise<void> => {
    await db.tests.put({ ...draft, total: draft.status === 'planned' ? null : draft.total })
    await rebandAll()
    onClose()
  }
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={initial ? t('adm.editTest') : t('adm.addTest')}
      width={480}
      footer={
        <>
          {initial && (
            <Button
              variant="danger"
              icon={Trash2}
              onClick={async () => {
                await db.tests.delete(initial.id)
                await rebandAll()
                onClose()
              }}
              className="mr-auto"
            >
              {t('common.delete')}
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" onClick={save} disabled={draft.status === 'taken' && draft.total === null}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <Select value={draft.type} onChange={(e) => setDraft({ ...blank(e.target.value as TestType), id: draft.id, status: draft.status, date: draft.date })}>
            {TESTS.map((x) => (
              <option key={x.type} value={x.type}>
                {x.label}
              </option>
            ))}
          </Select>
          <Select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as TestScore['status'] })}>
            <option value="taken">{t('adm.taken')}</option>
            <option value="planned">{t('adm.planned')}</option>
          </Select>
        </div>
        {draft.type === 'AP' && (
          <Select value={draft.subject ?? ''} onChange={(e) => setDraft({ ...draft, subject: e.target.value })}>
            <option value="">{t('adm.chooseSubject')}</option>
            {AP_CATALOG.map((a) => (
              <option key={a.en} value={a.en}>
                {a.en}
              </option>
            ))}
          </Select>
        )}
        <Input type="date" value={draft.date ?? ''} onChange={(e) => setDraft({ ...draft, date: e.target.value || null })} />
        {draft.status === 'taken' && (
          <>
            {def.sections.length > 0 && (
              <div className="grid grid-cols-4 gap-2">
                {def.sections.map((x) => (
                  <label key={x.key} className="text-meta text-fg-3">
                    {x.label}
                    <Input type="number" min={0} max={x.max} step={def.step} value={draft.sections[x.key] ?? ''} onChange={(e) => setSection(x.key, e.target.value)} className="mt-1 tabular" />
                  </label>
                ))}
              </div>
            )}
            <label className="block text-meta text-fg-3">
              {t('adm.total')} {def.max ? `(≤ ${def.max})` : ''}
              <Input
                type="number"
                min={0}
                max={def.max}
                step={def.step}
                value={draft.total ?? ''}
                onChange={(e) => setDraft({ ...draft, total: e.target.value === '' ? null : Number(e.target.value) })}
                className="mt-1 tabular"
              />
            </label>
            {sum !== null && draft.type === 'TOEFL' && sum > 0 && sum !== draft.total && <p className="text-meta text-warn">{t('adm.sumMismatch', { sum })}</p>}
          </>
        )}
      </div>
    </Dialog>
  )
}

function TestsSection({ d }: { d: AdmissionsData }): ReactNode {
  const { t } = useTranslation()
  const [editing, setEditing] = useState<{ open: boolean; test: TestScore | null; type: TestType }>({ open: false, test: null, type: 'TOEFL' })
  const types: TestType[] = ['TOEFL', 'IELTS', 'DET', 'SAT', 'ACT']
  const shown = types.filter((x) => d.tests.some((s) => s.type === x) || x === 'TOEFL' || x === 'SAT')
  const setTarget = (type: TestType, v: string): void => {
    const targets = { ...d.profile.targets }
    if (v === '') delete targets[type]
    else targets[type] = Number(v)
    saveProfile({ ...d.profile, targets })
  }
  return (
    <section>
      <SectionLabel icon={ClipboardCheck} action={<Button variant="ghost" size="sm" icon={Plus} onClick={() => setEditing({ open: true, test: null, type: 'TOEFL' })}>{t('adm.addTest')}</Button>}>
        {t('adm.tests')}
      </SectionLabel>
      <div className="mt-1 divide-y divide-line border-y border-line">
        {shown.map((type) => {
          const list = d.tests.filter((x) => x.type === type).sort((a, b) => (a.date ?? '9').localeCompare(b.date ?? '9'))
          const best = d.best[type]
          const def = testDef(type)
          return (
            <div key={type} className="grid grid-cols-[120px_minmax(0,1fr)_120px] gap-4 py-3">
              <div>
                <div className="text-sm font-medium">{def.label}</div>
                <div className="mt-0.5 text-meta text-fg-3">
                  {best ? t('adm.bestN', { n: best.total }) : t('adm.notTaken')}
                  {best?.combined && best.combined > best.total ? ` · ${type === 'TOEFL' ? 'MyBest' : 'Superscore'} ${best.combined}` : ''}
                </div>
                {best && d.profile.targets[type] ? (
                  <Progress value={Math.max(best.total, best.combined ?? 0)} max={d.profile.targets[type]!} tone={Math.max(best.total, best.combined ?? 0) >= d.profile.targets[type]! ? 'ok' : 'neutral'} className="mt-1.5 w-24" />
                ) : null}
              </div>
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                {list.map((x) => (
                  <button
                    key={x.id}
                    onClick={() => setEditing({ open: true, test: x, type })}
                    className={cx('rounded-sm border px-2 py-0.5 text-sm tabular hover:border-line-strong', x.status === 'planned' ? 'border-dashed border-line text-fg-3' : 'border-line text-fg')}
                  >
                    {x.status === 'planned' ? t('adm.plannedOn', { date: x.date ? dayLabel(x.date) : '?' }) : `${x.total}`}
                    {x.status === 'taken' && x.date && <span className="ml-1.5 text-meta text-fg-3">{dayLabel(x.date)}</span>}
                  </button>
                ))}
                <button onClick={() => setEditing({ open: true, test: null, type })} className="rounded-sm px-1.5 py-0.5 text-meta text-fg-3 hover:bg-hover hover:text-fg">
                  + {t('adm.addAttempt')}
                </button>
                {list.filter((x) => x.total !== null).length >= 2 && (
                  <span className="ml-2">
                    <Sparkline values={list.filter((x) => x.total !== null).map((x) => x.total)} width={72} />
                  </span>
                )}
              </div>
              <label className="flex items-center justify-end gap-2 text-meta text-fg-3">
                {t('adm.target')}
                <Input type="number" min={0} max={def.max} step={def.step} defaultValue={d.profile.targets[type] ?? ''} onBlur={(e) => setTarget(type, e.target.value)} className="h-7 w-16 text-right tabular" />
              </label>
            </div>
          )
        })}
      </div>
      <TestDialog open={editing.open} initial={editing.test} defaultType={editing.type} onClose={() => setEditing({ ...editing, open: false })} />
    </section>
  )
}

// ---------- Courses / APs ----------

function ApSection({ d }: { d: AdmissionsData }): ReactNode {
  const { t, i18n } = useTranslation()
  const courses = useCurrentCourses() ?? []
  const pctOf = usePercentages()
  const [subject, setSubject] = useState('')
  const [year, setYear] = useState('')
  const [advice, setAdvice] = useState(false)
  const [apTest, setApTest] = useState<{ open: boolean; test: TestScore | null }>({ open: false, test: null })
  const startYear = d.profile.gradYear - 4
  const years = [0, 1, 2, 3].map((i) => `${startYear + i}-${startYear + i + 1}`)
  const apScores = d.tests.filter((x) => x.type === 'AP')
  const taken = new Set(d.aps.taken.map((a) => a.subject))
  const planned = d.profile.plannedAps

  const add = (): void => {
    if (!subject || !year) return
    saveProfile({ ...d.profile, plannedAps: [...planned.filter((p) => p.subject !== subject), { subject, year }] })
    setSubject('')
  }
  const remove = (s: string): void => {
    saveProfile({ ...d.profile, plannedAps: planned.filter((p) => p.subject !== s) })
  }
  const grades = courses
    .map((c) => {
      const p = pctOf?.(c) ?? null
      return `${c.displayName}: ${p === null ? 'no grade yet' : `${p.toFixed(1)}% (${letterFor(p).letter})`}`
    })
    .join('\n')

  return (
    <section>
      <SectionLabel icon={BookOpen} count={d.aps.taken.length + d.aps.planned.length} action={<Button variant="ghost" size="sm" icon={Sparkles} onClick={() => setAdvice(true)}>{t('adm.apAdvice')}</Button>}>
        {t('adm.apSection')}
      </SectionLabel>
      <div className="mt-1 divide-y divide-line border-y border-line text-sm">
        {d.aps.taken.map((a) => {
          const score = apScores.find((x) => x.subject === a.subject && x.status === 'taken')
          return (
            <div key={a.subject} className="flex items-center gap-3 py-2">
              <span className="min-w-0 flex-1 truncate">{apName(a.subject, i18n.language)}</span>
              <span className="text-meta text-fg-3">{a.inProgress ? t('adm.inProgress') : a.year}</span>
              <button
                onClick={() => setApTest({ open: true, test: score ?? { id: uid(), type: 'AP', status: 'taken', date: null, total: null, sections: {}, subject: a.subject, createdAt: Date.now() } })}
                className="w-20 rounded-sm px-1.5 py-0.5 text-right text-meta text-fg-3 hover:bg-hover hover:text-fg"
              >
                {score?.total ? t('adm.apScoreN', { n: score.total }) : t('adm.addApScore')}
              </button>
            </div>
          )
        })}
        {planned
          .filter((p) => !taken.has(p.subject))
          .map((p) => (
            <div key={p.subject} className="group flex items-center gap-3 py-2">
              <span className="min-w-0 flex-1 truncate text-fg-2">{apName(p.subject, i18n.language)}</span>
              <span className="text-meta text-fg-3">{t('adm.plannedFor', { year: p.year })}</span>
              <button onClick={() => remove(p.subject)} className="w-20 text-right text-fg-3 opacity-0 group-hover:opacity-100 hover:text-bad" aria-label={t('common.delete')}>
                <Icon icon={X} size={14} className="ml-auto" />
              </button>
            </div>
          ))}
        {d.aps.taken.length + planned.length === 0 && <p className="py-3 text-fg-3">{t('adm.noAps')}</p>}
      </div>
      <div className="mt-2 flex gap-2">
        <Select value={subject} onChange={(e) => setSubject(e.target.value)} className="flex-1">
          <option value="">{t('adm.addPlannedAp')}</option>
          {AP_GROUPS.map((g) => (
            <optgroup key={g} label={t(`adm.apGroup.${g}`)}>
              {AP_CATALOG.filter((a) => a.group === g && !taken.has(a.en)).map((a) => (
                <option key={a.en} value={a.en}>
                  {i18n.language === 'en' ? a.en : `${a.zh} · ${a.en}`}
                </option>
              ))}
            </optgroup>
          ))}
        </Select>
        <Select value={year} onChange={(e) => setYear(e.target.value)} className="w-36">
          <option value="">{t('adm.schoolYear')}</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </Select>
        <Button onClick={add} disabled={!subject || !year}>
          {t('common.add')}
        </Button>
      </div>
      <p className="mt-1.5 text-meta text-fg-3">{t('adm.apCatalogNote')}</p>
      <AiDialog
        open={advice}
        onClose={() => setAdvice(false)}
        title={t('adm.apAdvice')}
        cacheKey="admissions.apAdvice"
        run={(onText) => stream({ messages: apAdviceMessages(d.summary, AP_CATALOG.map((a) => a.en), grades), temperature: 0.4 }, onText)}
      />
      <TestDialog open={apTest.open} initial={apTest.test} defaultType="AP" onClose={() => setApTest({ open: false, test: null })} />
    </section>
  )
}

// ---------- GPA ----------

function GpaSection({ d }: { d: AdmissionsData }): ReactNode {
  const { t } = useTranslation()
  const [row, setRow] = useState({ year: '', weighted: '', unweighted: '', credits: '' })
  const add = (): void => {
    if (!row.year) return
    const entry = { year: row.year, weighted: row.weighted ? Number(row.weighted) : null, unweighted: row.unweighted ? Number(row.unweighted) : null, credits: row.credits ? Number(row.credits) : null }
    saveProfile({ ...d.profile, pastGpa: [...d.profile.pastGpa.filter((p) => p.year !== row.year), entry] })
    setRow({ year: '', weighted: '', unweighted: '', credits: '' })
  }
  return (
    <section>
      <SectionLabel icon={GraduationCap}>{t('adm.gpaSection')}</SectionLabel>
      <table className="mt-1 w-full border-y border-line text-sm">
        <thead>
          <tr className="border-b border-line text-left text-meta text-fg-3">
            <th className="h-8 font-medium">{t('adm.schoolYear')}</th>
            <th className="text-right font-medium">{t('grades.weightedGpa')}</th>
            <th className="text-right font-medium">{t('grades.unweightedGpa')}</th>
            <th className="text-right font-medium">{t('grades.credits')}</th>
            <th className="w-40 pl-6 font-medium">{t('adm.gpaSource')}</th>
          </tr>
        </thead>
        <tbody className="tabular">
          {d.gpa.years.map((y) => (
            <tr key={y.year} className="group border-b border-line/60">
              <td className="py-2">{y.year}</td>
              <td className="text-right">{fmtGpa(y.weighted)}</td>
              <td className="text-right">{fmtGpa(y.unweighted)}</td>
              <td className="text-right text-fg-2">{y.credits}</td>
              <td className="pl-6 text-meta text-fg-3">
                {y.current ? (
                  t('adm.gpaAuto')
                ) : (
                  <span className="flex items-center justify-between">
                    {t('adm.gpaManual')}
                    <button
                      onClick={() => saveProfile({ ...d.profile, pastGpa: d.profile.pastGpa.filter((p) => p.year !== y.year) })}
                      className="opacity-0 group-hover:opacity-100 hover:text-bad"
                      aria-label={t('common.delete')}
                    >
                      <Icon icon={X} size={13} />
                    </button>
                  </span>
                )}
              </td>
            </tr>
          ))}
          <tr className="font-medium">
            <td className="py-2">{t('adm.cumulative')}</td>
            <td className="text-right">{fmtGpa(d.gpa.weighted)}</td>
            <td className="text-right">{fmtGpa(d.gpa.unweighted)}</td>
            <td />
            <td />
          </tr>
        </tbody>
      </table>
      <div className="mt-2 grid grid-cols-[1fr_1fr_1fr_1fr_auto] gap-2">
        <Input value={row.year} onChange={(e) => setRow({ ...row, year: e.target.value })} placeholder="2025-2026" />
        <Input type="number" step={0.01} value={row.weighted} onChange={(e) => setRow({ ...row, weighted: e.target.value })} placeholder={t('grades.weightedGpa')} />
        <Input type="number" step={0.01} value={row.unweighted} onChange={(e) => setRow({ ...row, unweighted: e.target.value })} placeholder={t('grades.unweightedGpa')} />
        <Input type="number" step={0.25} value={row.credits} onChange={(e) => setRow({ ...row, credits: e.target.value })} placeholder={t('grades.credits')} />
        <Button onClick={add} disabled={!/^\d{4}-\d{4}$/.test(row.year)}>
          {t('common.add')}
        </Button>
      </div>
      <p className="mt-1.5 text-meta text-fg-3">{t('adm.gpaHint')}</p>
    </section>
  )
}

// ---------- Activities ----------

function Counter({ value, max }: { value: string; max: number }): ReactNode {
  return <span className={cx('text-meta tabular', value.length > max ? 'text-bad' : 'text-fg-3')}>{value.length}/{max}</span>
}

function GradePicker({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }): ReactNode {
  return (
    <div className="flex gap-1">
      {[9, 10, 11, 12].map((g) => (
        <button
          key={g}
          type="button"
          onClick={() => onChange(value.includes(g) ? value.filter((x) => x !== g) : [...value, g].sort())}
          className={cx('h-8 w-10 rounded-sm border text-sm', value.includes(g) ? 'border-fg-2 bg-active text-fg' : 'border-line-strong text-fg-3 hover:text-fg')}
        >
          {g}
        </button>
      ))}
    </div>
  )
}

function ActivityDialog({ open, onClose, initial, nextOrder }: { open: boolean; onClose: () => void; initial: Activity | null; nextOrder: number }): ReactNode {
  const { t } = useTranslation()
  const blank = (): Activity => ({ id: uid(), order: nextOrder, category: 'Other Club/Activity', role: '', org: '', description: '', grades: [], timing: 'school', hoursPerWeek: 2, weeksPerYear: 30, createdAt: Date.now() })
  const [a, setA] = useState<Activity>(initial ?? blank())
  useEffect(() => {
    if (open) setA(initial ?? blank())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial])
  const valid = a.role.trim() && a.org.trim() && a.description.length <= LIMITS.description && a.role.length <= LIMITS.role && a.org.length <= LIMITS.org
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={initial ? t('adm.editActivity') : t('adm.addActivity')}
      description={t('adm.activityHint')}
      width={560}
      footer={
        <>
          {initial && (
            <Button
              variant="danger"
              icon={Trash2}
              className="mr-auto"
              onClick={async () => {
                await db.activities.delete(initial.id)
                onClose()
              }}
            >
              {t('common.delete')}
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="primary"
            disabled={!valid}
            onClick={async () => {
              await db.activities.put(a)
              onClose()
            }}
          >
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Select value={a.category} onChange={(e) => setA({ ...a, category: e.target.value })}>
          {ACTIVITY_TYPES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
        <div>
          <div className="mb-1 flex justify-between text-meta text-fg-3">
            {t('adm.role')} <Counter value={a.role} max={LIMITS.role} />
          </div>
          <Input value={a.role} onChange={(e) => setA({ ...a, role: e.target.value })} placeholder="Founder / Captain / Volunteer…" />
        </div>
        <div>
          <div className="mb-1 flex justify-between text-meta text-fg-3">
            {t('adm.org')} <Counter value={a.org} max={LIMITS.org} />
          </div>
          <Input value={a.org} onChange={(e) => setA({ ...a, org: e.target.value })} />
        </div>
        <div>
          <div className="mb-1 flex justify-between text-meta text-fg-3">
            {t('adm.description')} <Counter value={a.description} max={LIMITS.description} />
          </div>
          <textarea
            rows={3}
            value={a.description}
            onChange={(e) => setA({ ...a, description: e.target.value })}
            placeholder={t('adm.descriptionPlaceholder')}
            className="w-full resize-none rounded-sm border border-line-strong bg-raised px-2.5 py-2 text-sm outline-none focus:border-accent"
          />
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <label className="text-meta text-fg-3">
            {t('adm.grades')}
            <div className="mt-1">
              <GradePicker value={a.grades} onChange={(grades) => setA({ ...a, grades })} />
            </div>
          </label>
          <label className="text-meta text-fg-3">
            {t('adm.timing')}
            <Select value={a.timing} onChange={(e) => setA({ ...a, timing: e.target.value as Activity['timing'] })} className="mt-1 w-32">
              <option value="school">{t('adm.timingSchool')}</option>
              <option value="break">{t('adm.timingBreak')}</option>
              <option value="year">{t('adm.timingYear')}</option>
            </Select>
          </label>
          <label className="text-meta text-fg-3">
            {t('adm.hoursPerWeek')}
            <Input type="number" min={0} value={a.hoursPerWeek} onChange={(e) => setA({ ...a, hoursPerWeek: Number(e.target.value) })} className="mt-1 w-20 tabular" />
          </label>
          <label className="text-meta text-fg-3">
            {t('adm.weeksPerYear')}
            <Input type="number" min={0} max={52} value={a.weeksPerYear} onChange={(e) => setA({ ...a, weeksPerYear: Number(e.target.value) })} className="mt-1 w-20 tabular" />
          </label>
        </div>
      </div>
    </Dialog>
  )
}

/** Structured activity review: overall points, then per-activity ratings and one tip each. */
function ActivityReviewDialog({ open, onClose, d }: { open: boolean; onClose: () => void; d: AdmissionsData }): ReactNode {
  const { t } = useTranslation()
  const key = 'admissions.activityReview'
  const [raw, setRaw] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { data, text } = readStored(raw, activityReviewSchema)

  const run = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      const r = await chatJson(activityReviewMessages(d.summary), activityReviewSchema, 0.4)
      setRaw(r)
      await setKV(key, r)
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (!open) return
    getKV<unknown>(key, null).then((v) => {
      setRaw(v)
      if (!readStored(v, activityReviewSchema).data) run()
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('adm.reviewActivities')}
      width={760}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.close')}
          </Button>
          <Button icon={Sparkles} onClick={run} loading={busy}>
            {t('adm.regenerate')}
          </Button>
        </>
      }
    >
      {error ? (
        <p className="text-sm text-bad">{error}</p>
      ) : data ? (
        <div className={cx('space-y-6', busy && 'opacity-60')}>
          <Insight label={t('adm.overall')}>
            <ul className="space-y-1.5">
              {data.overall.map((x) => (
                <li key={x} className="selectable flex gap-2 text-sm leading-relaxed text-fg">
                  <span className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-fg-3" />
                  {x}
                </li>
              ))}
            </ul>
          </Insight>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-meta text-fg-3">
                <th className="h-8 w-8 font-medium">#</th>
                <th className="font-medium">{t('adm.activity')}</th>
                <th className="w-16 font-medium">{t('adm.depth')}</th>
                <th className="w-16 font-medium">{t('adm.leadership')}</th>
                <th className="w-16 font-medium">{t('adm.impact')}</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((it) => {
                const a = d.activities[it.index - 1]
                return (
                  <tr key={it.index} className="border-b border-line/70 align-top">
                    <td className="py-2.5 text-fg-3 tabular">{it.index}</td>
                    <td className="py-2.5 pr-4">
                      <div className="font-medium">{a ? `${a.role} · ${a.org}` : '—'}</div>
                      <div className="selectable mt-1 flex gap-1.5 text-fg-2">
                        <Icon icon={Lightbulb} size={13} className="mt-[3px] shrink-0 text-warn" />
                        {it.tip}
                      </div>
                    </td>
                    <td className="py-3.5">
                      <Dots value={it.depth} label={t('adm.depth')} />
                    </td>
                    <td className="py-3.5">
                      <Dots value={it.leadership} label={t('adm.leadership')} />
                    </td>
                    <td className="py-3.5">
                      <Dots value={it.impact} label={t('adm.impact')} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : text ? (
        <Markdown text={text} />
      ) : (
        <p className="anim-pulse text-sm text-fg-3">{t('ai.thinking')}</p>
      )}
    </Dialog>
  )
}

function ActivitiesSection({ d }: { d: AdmissionsData }): ReactNode {
  const { t } = useTranslation()
  const [editing, setEditing] = useState<{ open: boolean; a: Activity | null }>({ open: false, a: null })
  const [review, setReview] = useState(false)
  const move = async (i: number, dir: -1 | 1): Promise<void> => {
    const list = [...d.activities]
    const j = i + dir
    if (j < 0 || j >= list.length) return
    ;[list[i], list[j]] = [list[j], list[i]]
    await db.activities.bulkPut(list.map((a, k) => ({ ...a, order: k })))
  }
  const span = (g: number[]): string => (g.length ? (g.length > 1 ? `${g[0]}–${g[g.length - 1]}` : String(g[0])) : '—')
  return (
    <section>
      <SectionLabel
        icon={Users}
        count={d.activities.length}
        action={
          <div className="flex gap-1">
            <Button variant="ghost" size="sm" icon={Sparkles} onClick={() => setReview(true)} disabled={!d.activities.length}>
              {t('adm.reviewActivities')}
            </Button>
            <Button variant="ghost" size="sm" icon={Plus} onClick={() => setEditing({ open: true, a: null })}>
              {t('common.add')}
            </Button>
          </div>
        }
      >
        {t('adm.activities')}
      </SectionLabel>
      {d.activities.length > LIMITS.activities && <p className="mt-1 text-meta text-warn">{t('adm.tooManyActivities')}</p>}
      <div className="mt-1 divide-y divide-line border-y border-line">
        {d.activities.map((a, i) => (
          <div key={a.id} onClick={() => setEditing({ open: true, a })} className="group -mx-2 flex gap-3 rounded-md px-2 py-2.5 hover:bg-hover">
            <span className="w-5 pt-px text-sm text-fg-3 tabular">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm">
                <span className="font-medium">{a.role}</span>
                <span className="text-fg-2"> · {a.org}</span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1">
                <Tag>{a.category}</Tag>
                <Tag title={t('adm.grades')}>G{span(a.grades)}</Tag>
                <Tag title={t('adm.hoursLine', { h: a.hoursPerWeek, w: a.weeksPerYear })}>{t('adm.hoursShort', { h: a.hoursPerWeek })}</Tag>
              </div>
              <p className="selectable mt-1 line-clamp-2 text-sm text-fg-2">{a.description}</p>
            </div>
            <div className="flex flex-col opacity-0 group-hover:opacity-100" onClick={(e) => e.stopPropagation()}>
              <IconButton icon={ArrowUp} size="sm" label={t('adm.moveUp')} onClick={() => move(i, -1)} disabled={i === 0} />
              <IconButton icon={ArrowDown} size="sm" label={t('adm.moveDown')} onClick={() => move(i, 1)} disabled={i === d.activities.length - 1} />
            </div>
          </div>
        ))}
        {!d.activities.length && <p className="py-3 text-sm text-fg-3">{t('adm.noActivities')}</p>}
      </div>
      <ActivityDialog open={editing.open} initial={editing.a} nextOrder={d.activities.length} onClose={() => setEditing({ open: false, a: null })} />
      <ActivityReviewDialog open={review} onClose={() => setReview(false)} d={d} />
    </section>
  )
}

// ---------- Honors ----------

function HonorsSection({ d }: { d: AdmissionsData }): ReactNode {
  const { t } = useTranslation()
  const [draft, setDraft] = useState<{ title: string; level: HonorLevel; grades: number[] }>({ title: '', level: 'school', grades: [] })
  const add = async (): Promise<void> => {
    if (!draft.title.trim()) return
    await db.honors.add({ id: uid(), order: d.honors.length, title: draft.title.trim(), level: draft.level, grades: draft.grades, createdAt: Date.now() })
    setDraft({ title: '', level: 'school', grades: [] })
  }
  return (
    <section>
      <SectionLabel icon={Award} count={d.honors.length}>
        {t('adm.honors')}
      </SectionLabel>
      <div className="mt-1 divide-y divide-line border-y border-line">
        {d.honors.map((h: Honor) => (
          <div key={h.id} className="group flex items-center gap-3 py-2 text-sm">
            <span className="min-w-0 flex-1 truncate">{h.title}</span>
            <span className="text-meta text-fg-3">{t(`adm.level.${h.level}`)}</span>
            <span className="w-16 text-right text-meta text-fg-3">{t('adm.gradesN', { grades: h.grades.join(', ') || '—' })}</span>
            <button onClick={() => db.honors.delete(h.id)} className="text-fg-3 opacity-0 group-hover:opacity-100 hover:text-bad" aria-label={t('common.delete')}>
              <Icon icon={X} size={14} />
            </button>
          </div>
        ))}
        {!d.honors.length && <p className="py-3 text-sm text-fg-3">{t('adm.noHonors')}</p>}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[240px] flex-1">
          <Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder={t('adm.honorPlaceholder')} className="pr-14" />
          <span className="absolute top-1/2 right-2 -translate-y-1/2">
            <Counter value={draft.title} max={LIMITS.honorTitle} />
          </span>
        </div>
        <Select value={draft.level} onChange={(e) => setDraft({ ...draft, level: e.target.value as HonorLevel })} className="w-32">
          {(['school', 'regional', 'national', 'international'] as HonorLevel[]).map((l) => (
            <option key={l} value={l}>
              {t(`adm.level.${l}`)}
            </option>
          ))}
        </Select>
        <GradePicker value={draft.grades} onChange={(grades) => setDraft({ ...draft, grades })} />
        <Button onClick={add} disabled={!draft.title.trim() || draft.title.length > LIMITS.honorTitle || d.honors.length >= LIMITS.honors}>
          {t('common.add')}
        </Button>
      </div>
    </section>
  )
}

// ---------- Basics & preferences ----------

function ListInput({ value, onSave, placeholder }: { value: string[]; onSave: (v: string[]) => void; placeholder: string }): ReactNode {
  const [text, setText] = useState(value.join(', '))
  useEffect(() => setText(value.join(', ')), [value])
  return (
    <Input
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => onSave(text.split(/[,，、]/).map((s) => s.trim()).filter(Boolean))}
      placeholder={placeholder}
      className="w-72"
    />
  )
}

function BasicsSection({ d }: { d: AdmissionsData }): ReactNode {
  const { t } = useTranslation()
  const p = d.profile
  const set = (patch: Partial<AdmissionsProfile>): Promise<string> => saveProfile({ ...p, ...patch })
  const pref = (patch: Partial<AdmissionsProfile['preferences']>): Promise<string> => set({ preferences: { ...p.preferences, ...patch } })
  const now = new Date().getFullYear()
  return (
    <section>
      <SectionLabel icon={UserRound}>{t('adm.basics')}</SectionLabel>
      <div className="mt-1 divide-y divide-line border-y border-line">
        <Field label={t('adm.gradYear')} hint={t('adm.gradYearHint')}>
          <Select value={String(p.gradYear)} onChange={(e) => set({ gradYear: Number(e.target.value) })} className="w-28">
            {[0, 1, 2, 3, 4].map((i) => (
              <option key={i} value={now + i}>
                {now + i}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('adm.majors')}>
          <ListInput value={p.majors} onSave={(majors) => set({ majors })} placeholder="Economics, Data Science" />
        </Field>
        <Field label={t('adm.countries')}>
          <ListInput value={p.countries} onSave={(countries) => set({ countries })} placeholder={t('adm.countriesPlaceholder')} />
        </Field>
        <Field label={t('adm.prefSize')}>
          <Select value={p.preferences.size} onChange={(e) => pref({ size: e.target.value as AdmissionsProfile['preferences']['size'] })} className="w-36">
            {(['any', 'small', 'medium', 'large'] as const).map((v) => (
              <option key={v} value={v}>
                {t(`adm.size.${v}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('adm.prefSetting')}>
          <Select value={p.preferences.setting} onChange={(e) => pref({ setting: e.target.value as AdmissionsProfile['preferences']['setting'] })} className="w-36">
            {(['any', 'urban', 'suburban', 'rural'] as const).map((v) => (
              <option key={v} value={v}>
                {t(`adm.setting.${v}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('adm.prefType')}>
          <Select value={p.preferences.type} onChange={(e) => pref({ type: e.target.value as AdmissionsProfile['preferences']['type'] })} className="w-36">
            {(['any', 'university', 'lac'] as const).map((v) => (
              <option key={v} value={v}>
                {t(`adm.type.${v}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('adm.prefAid')} hint={t('adm.prefAidHint')}>
          <Switch checked={p.preferences.aid} onChange={(aid) => pref({ aid })} />
        </Field>
      </div>
    </section>
  )
}

function bragSheet(d: AdmissionsData, t: (k: string) => string): string {
  const best = Object.values(d.best).map((b) => `${b!.type} ${Math.max(b!.total, b!.combined ?? 0)}`).join(' · ')
  return [
    `# Brag Sheet`,
    ``,
    `**${t('adm.gradYear')}**: ${d.profile.gradYear} · **${t('adm.majors')}**: ${d.profile.majors.join(', ') || '—'}`,
    ``,
    `## Academics`,
    `- Cumulative GPA: ${fmtGpa(d.gpa.weighted)} weighted / ${fmtGpa(d.gpa.unweighted)} unweighted`,
    `- AP courses: ${d.aps.taken.map((a) => a.subject).join(', ') || '—'}`,
    `- Planned AP courses: ${d.aps.planned.map((a) => `${a.subject} (${a.year})`).join(', ') || '—'}`,
    `- Tests: ${best || '—'}`,
    ``,
    `## Activities`,
    ...d.activities.map((a, i) => `${i + 1}. **${a.role}, ${a.org}** (${a.category}; grades ${a.grades.join(', ')}; ${a.hoursPerWeek} h/wk, ${a.weeksPerYear} wk/yr) — ${a.description}`),
    ``,
    `## Honors`,
    ...d.honors.map((h) => `- ${h.title} (${h.level}, grade ${h.grades.join(', ')})`),
    ``
  ].join('\n')
}

export function Profile({ d }: { d: AdmissionsData }): ReactNode {
  const { t } = useTranslation()
  const { notify } = useUI()
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-14 gap-y-10">
      <div className="space-y-10">
        <BasicsSection d={d} />
        <GpaSection d={d} />
        <ApSection d={d} />
      </div>
      <div className="space-y-10">
        <TestsSection d={d} />
        <ActivitiesSection d={d} />
        <HonorsSection d={d} />
        <section>
          <SectionLabel icon={FileText}>{t('adm.bragSheet')}</SectionLabel>
          <p className="mt-1 mb-2 text-sm text-fg-2">{t('adm.bragSheetHint')}</p>
          <Button
            icon={Copy}
            onClick={async () => {
              await navigator.clipboard.writeText(bragSheet(d, t))
              notify(t('adm.bragCopied'))
            }}
          >
            {t('adm.copyBrag')}
          </Button>
        </section>
      </div>
    </div>
  )
}
