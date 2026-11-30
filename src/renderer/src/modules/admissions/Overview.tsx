import { format } from 'date-fns'
import { ArrowRight, CalendarRange, ListChecks, PieChart } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CountdownTag, Insight, Progress, StatRow, StatTile, Tag } from '../../components/kit'
import { Bar, Button, SectionLabel } from '../../components/ui'
import { AiError, chatJson, errorText } from '../../lib/ai'
import { balance, effective, gradeLevel, nextDeadline } from '../../lib/admissions'
import { diagnosisMessages, diagnosisSchema } from '../../lib/admissionsPrompts'
import { dayLabel } from '../../lib/dates'
import { setKV } from '../../lib/db'
import { fmtGpa } from '../../lib/grading'
import { useKV } from '../../lib/hooks'
import { useUI } from '../../lib/store'
import { readStored } from '../../lib/structured'
import { BAND_TONE, BandTag, KindTag } from './parts'
import { completeness, completenessChecks, type AdmissionsData } from './useAdmissions'

const DIAG_KEY = 'admissions.diagnosis'

function Diagnosis({ d }: { d: AdmissionsData }): ReactNode {
  const { t, i18n } = useTranslation()
  const saved = useKV<{ data?: unknown; text?: string; at: number; lang: string } | null>(DIAG_KEY, null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const started = useRef(false)
  const parsed = readStored(saved?.data ?? saved?.text ?? null, diagnosisSchema)
  const schoolsLine = d.schools.map((s) => `${s.name} (${s.band ?? '?'})`).join(', ')

  const run = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      const data = await chatJson(diagnosisMessages(d.summary, schoolsLine), diagnosisSchema, 0.4)
      await setKV(DIAG_KEY, { data, at: Date.now(), lang: i18n.language })
    } catch (e) {
      setError(e instanceof AiError && e.code === 'no_key' ? null : errorText(e))
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (started.current) return
    started.current = true
    if (!saved || saved.lang !== i18n.language || !parsed.data) run()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const headline = parsed.data?.headline ?? parsed.text
  return (
    <Insight
      className="mb-9"
      label={t('adm.diagnosis')}
      onRefresh={run}
      busy={busy}
      headline={
        headline ??
        (busy ? <span className="anim-pulse font-normal text-fg-3">{t('ai.thinking')}</span> : <span className="text-sm font-normal text-fg-3">{error ?? t('adm.diagnosisEmpty')}</span>)
      }
    >
      {parsed.data?.actions.length ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-meta text-fg-3">{t('adm.nextMoves')}</span>
          {parsed.data.actions.map((a) => (
            <Tag key={a} icon={ArrowRight}>
              {a}
            </Tag>
          ))}
        </div>
      ) : null}
    </Insight>
  )
}

export function Overview({ d }: { d: AdmissionsData }): ReactNode {
  const { t } = useTranslation()
  const { go } = useUI()
  const b = balance(d.schools)
  const total = b.reach + b.target + b.likely
  const next = nextDeadline(d.schools)
  const upcoming = d.milestones.filter((m) => !m.done && m.date >= format(new Date(), 'yyyy-MM-dd')).slice(0, 5)
  const lang = d.best.TOEFL ?? d.best.IELTS ?? d.best.DET
  const test = d.best.SAT ?? d.best.ACT
  const langTarget = lang ? d.profile.targets[lang.type] : d.profile.targets.TOEFL
  const testTarget = test ? d.profile.targets[test.type] : d.profile.targets.SAT
  const pct = completeness(d)
  const missing = completenessChecks(d).filter((c) => !c.ok)
  const toView = (view: string) => () => go({ page: 'admissions', view })

  return (
    <div>
      <StatRow className="mb-8 border-y border-line py-4">
        <StatTile label={t('adm.cumGpa')} value={fmtGpa(d.gpa.weighted)} sub={`/ ${fmtGpa(d.gpa.unweighted)}`} onClick={toView('profile')} />
        <StatTile label={t('adm.apCourses')} value={d.aps.taken.length} sub={t('adm.apPlannedN', { count: d.aps.planned.length })} onClick={toView('profile')} />
        <StatTile
          label={lang ? lang.type : t('adm.englishTest')}
          value={effective(lang) ?? '—'}
          sub={langTarget ? t('adm.targetN', { n: langTarget }) : undefined}
          onClick={toView('profile')}
        >
          {lang && langTarget ? <Progress value={effective(lang) ?? 0} max={langTarget} tone={(effective(lang) ?? 0) >= langTarget ? 'ok' : 'neutral'} className="mt-2 max-w-[160px]" /> : null}
        </StatTile>
        <StatTile label={test ? test.type : 'SAT / ACT'} value={effective(test) ?? '—'} sub={testTarget ? t('adm.targetN', { n: testTarget }) : undefined} onClick={toView('profile')}>
          {testTarget ? <Progress value={effective(test) ?? 0} max={testTarget} tone={(effective(test) ?? 0) >= testTarget ? 'ok' : 'neutral'} className="mt-2 max-w-[160px]" /> : null}
        </StatTile>
      </StatRow>

      <Diagnosis d={d} />

      <div className="grid grid-cols-2 gap-14">
        <section>
          <SectionLabel icon={PieChart} count={total} action={<Button variant="ghost" size="sm" onClick={toView('schools')}>{t('adm.openSchools')}</Button>}>
            {t('adm.listBalance')}
          </SectionLabel>
          {total === 0 ? (
            <p className="py-3 text-sm text-fg-3">{t('adm.noSchools')}</p>
          ) : (
            <>
              <div className="mt-3 flex h-2 overflow-hidden rounded-full">
                {(['reach', 'target', 'likely'] as const).map((band) =>
                  b[band] ? (
                    <div
                      key={band}
                      style={{ width: `${(b[band] / total) * 100}%`, background: `color-mix(in srgb, var(--${BAND_TONE[band]}) 55%, transparent)` }}
                      className="border-r-2 border-bg last:border-r-0"
                    />
                  ) : null
                )}
              </div>
              <div className="mt-3 flex gap-6">
                {(['reach', 'target', 'likely'] as const).map((band) => (
                  <div key={band} className="flex items-baseline gap-2">
                    <BandTag band={band} />
                    <span className="text-h2 font-semibold tabular">{b[band]}</span>
                  </div>
                ))}
              </div>
            </>
          )}
          {b.advice !== 'ok' && total > 0 && <p className="mt-3 text-sm text-warn">{t(`adm.advice.${b.advice}`)}</p>}
          {next && (
            <div className="mt-5 flex items-center gap-2 text-sm">
              <span className="text-fg-3">{t('adm.nextDeadlineLabel')}</span>
              <span className="truncate font-medium">
                {next.school.name} {next.school.round ?? ''}
              </span>
              <CountdownTag date={next.date} />
            </div>
          )}
        </section>

        <section>
          <SectionLabel icon={CalendarRange} action={<Button variant="ghost" size="sm" onClick={toView('roadmap')}>{t('adm.openRoadmap')}</Button>}>
            {t('adm.upNext')}
          </SectionLabel>
          {upcoming.length ? (
            <div className="mt-1">
              {upcoming.map((m) => (
                <div key={m.id} className="flex items-center gap-3 py-1.5 text-sm">
                  <span className="w-28 shrink-0 text-fg-3 tabular">{dayLabel(m.date)}</span>
                  <span className="min-w-0 flex-1 truncate">{m.title}</span>
                  <KindTag kind={m.kind} />
                </div>
              ))}
            </div>
          ) : (
            <p className="py-3 text-sm text-fg-3">{t('adm.noMilestones')}</p>
          )}
        </section>
      </div>

      <section className="mt-10 max-w-[560px]">
        <SectionLabel icon={ListChecks}>{t('adm.completeness')}</SectionLabel>
        <div className="mt-2 flex items-center gap-3">
          <Bar value={pct} className="flex-1" />
          <span className="text-sm font-medium tabular">{pct}%</span>
        </div>
        {missing.length > 0 ? (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-meta text-fg-3">{t('adm.missing')}</span>
            {missing.map((c) => (
              <button key={c.key} onClick={toView(c.view)}>
                <Tag tone="warn">{t(`adm.check.${c.key}`)}</Tag>
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-meta text-fg-3">{t('adm.gradeLine', { grade: gradeLevel(d.profile.gradYear), year: d.profile.gradYear })}</p>
        )}
      </section>
    </div>
  )
}
