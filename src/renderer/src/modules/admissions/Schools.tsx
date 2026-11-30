import { AlertTriangle, ArrowRight, Check, ClipboardList, Database, ExternalLink, FileText, Gauge, Plus, RefreshCw, Sparkles, StickyNote, Target, Trash2 } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { differenceInCalendarDays } from 'date-fns'
import { CountdownTag, InfoTip, RangeBar, StatRow, StatTile, toneText, type Tone } from '../../components/kit'
import { readStored } from '../../lib/structured'
import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { create } from 'zustand'
import { Markdown } from '../../components/Markdown'
import { Field, SidePanel } from '../../components/Page'
import { Button, cx, Dialog, Icon, Input, SectionLabel, Select, Spinner, Textarea } from '../../components/ui'
import { chatJson, errorText } from '../../lib/ai'
import { balance, bandFor, effective, saveSchoolInfo } from '../../lib/admissions'
import { extractInfoMessages, gapMessages, gapSchema, recommendMessages, recommendSchema, schoolInfoSchema } from '../../lib/admissionsPrompts'
import { fetchSchoolInfo, toInfo } from '../../lib/admissionsAi'
import { db, uid, type AppStatus, type Band, type School, type SchoolInfo } from '../../lib/db'
import { dayLabel, monthDay } from '../../lib/dates'
import { useUI } from '../../lib/store'
import { BandTag, SourceIcon, SourceTag } from './parts'
import type { AdmissionsData } from './useAdmissions'

const STATUSES: AppStatus[] = ['considering', 'applying', 'submitted', 'admitted', 'rejected', 'waitlisted', 'deferred']

// Schools currently being filled in by AI (shown as spinners in the table).
const useFilling = create<{ ids: string[]; set: (ids: string[]) => void }>((set) => ({ ids: [], set: (ids) => set({ ids }) }))

/** Asks the AI for a school's admissions facts (shown with a spinner in the table). */
export async function fillSchool(id: string): Promise<void> {
  const filling = useFilling.getState()
  filling.set([...filling.ids, id])
  try {
    await fetchSchoolInfo(id)
  } finally {
    useFilling.getState().set(useFilling.getState().ids.filter((x) => x !== id))
  }
}

function AddSchoolDialog({ open, onClose }: { open: boolean; onClose: () => void }): ReactNode {
  const { t } = useTranslation()
  const { notify } = useUI()
  const [name, setName] = useState('')
  const add = async (): Promise<void> => {
    const v = name.trim()
    if (!v) return
    const id = uid()
    await db.schools.add({ id, name: v, country: '', band: null, bandSource: 'rule', round: null, deadline: null, status: 'considering', info: null, notes: '', createdAt: Date.now(), updatedAt: Date.now() })
    setName('')
    onClose()
    fillSchool(id).catch((e) => notify(errorText(e), 'error'))
  }
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('adm.addSchool')}
      description={t('adm.addSchoolHint')}
      width={460}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" onClick={add} disabled={!name.trim()}>
            {t('common.add')}
          </Button>
        </>
      }
    >
      <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && add()} placeholder="University of Michigan" />
    </Dialog>
  )
}

function PasteDialog({ school, onClose, d }: { school: School | null; onClose: () => void; d: AdmissionsData }): ReactNode {
  const { t } = useTranslation()
  const { notify } = useUI()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => setText(''), [school?.id])
  const run = async (): Promise<void> => {
    if (!school) return
    setBusy(true)
    try {
      const r = await chatJson(extractInfoMessages(school.name, text), schoolInfoSchema, 0)
      // Keep estimate values for fields the page did not mention.
      const prev = school.info
      const merged = toInfo(r, 'verified')
      if (prev) {
        for (const k of Object.keys(merged) as (keyof SchoolInfo)[]) {
          const v = merged[k]
          if ((v === null || (Array.isArray(v) && !v.length)) && prev[k] !== undefined) (merged as unknown as Record<string, unknown>)[k] = prev[k]
        }
        merged.source = 'verified'
      }
      await saveSchoolInfo(school.id, merged, d.profile.gradYear, d.best)
      notify(t('adm.verified'))
      onClose()
    } catch (e) {
      notify(errorText(e), 'error')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog
      open={!!school}
      onClose={onClose}
      title={t('adm.pasteTitle', { school: school?.name ?? '' })}
      description={t('adm.pasteHint')}
      width={640}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" onClick={run} loading={busy} disabled={text.trim().length < 40}>
            {t('adm.extract')}
          </Button>
        </>
      }
    >
      <Textarea autoFocus rows={12} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('adm.pastePlaceholder')} />
    </Dialog>
  )
}

function RecommendDialog({ open, onClose, d }: { open: boolean; onClose: () => void; d: AdmissionsData }): ReactNode {
  const { t } = useTranslation()
  const { notify } = useUI()
  const [rows, setRows] = useState<{ name: string; country: string; band: Band; reason: string; gap: string; pick: boolean }[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (!open) return
    setRows(null)
    setError(null)
    chatJson(recommendMessages(d.summary, d.schools.map((s) => s.name)), recommendSchema, 0.5)
      .then((r) => setRows(r.schools.map((s) => ({ ...s, pick: true }))))
      .catch((e) => setError(errorText(e)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  const add = async (): Promise<void> => {
    const chosen = (rows ?? []).filter((r) => r.pick)
    const ids: string[] = []
    for (const r of chosen) {
      const id = uid()
      ids.push(id)
      await db.schools.add({ id, name: r.name, country: r.country, band: r.band, bandSource: 'ai', round: null, deadline: null, status: 'considering', info: null, notes: `${r.reason}\n${r.gap}`, createdAt: Date.now(), updatedAt: Date.now() })
    }
    onClose()
    notify(t('adm.addedSchools', { count: ids.length }))
    // Fill school data one by one so the list fills in progressively.
    for (const id of ids) await fillSchool(id).catch(() => undefined)
  }
  const count = (rows ?? []).filter((r) => r.pick).length
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('adm.recommend')}
      description={t('adm.recommendHint')}
      width={820}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" onClick={add} disabled={!count}>
            {t('adm.addN', { count })}
          </Button>
        </>
      }
    >
      {error ? (
        <p className="text-sm text-bad">{error}</p>
      ) : !rows ? (
        <p className="flex items-center gap-2 py-6 text-sm text-fg-3">
          <Spinner /> {t('adm.recommending')}
        </p>
      ) : (
        <div className="divide-y divide-line border-y border-line">
          {rows.map((r, i) => (
            <label key={r.name} className={cx('grid grid-cols-[20px_minmax(0,1fr)_80px] items-start gap-3 py-2.5', !r.pick && 'opacity-50')}>
              <input type="checkbox" checked={r.pick} onChange={(e) => setRows(rows.map((x, k) => (k === i ? { ...x, pick: e.target.checked } : x)))} className="mt-1 h-3.5 w-3.5 accent-[var(--accent)]" />
              <div className="min-w-0">
                <div className="text-sm font-medium">{r.name}</div>
                <div className="mt-0.5 text-sm text-fg-2">{r.reason}</div>
                <div className="mt-0.5 text-meta text-fg-3">{r.gap}</div>
              </div>
              <BandTag band={r.band} className="justify-end" />
            </label>
          ))}
        </div>
      )}
    </Dialog>
  )
}

function SchoolPanel({ school, d, onClose, onPaste }: { school: School | null; d: AdmissionsData; onClose: () => void; onPaste: (s: School) => void }): ReactNode {
  const { t } = useTranslation()
  const { notify } = useUI()
  const filling = useFilling((s) => s.ids)
  const [gapBusy, setGapBusy] = useState(false)
  if (!school) return <SidePanel open={false} onClose={onClose} title="">{null}</SidePanel>
  const i = school.info
  const why = bandFor(i, d.best)
  const set = (patch: Partial<School>): Promise<number> => db.schools.update(school.id, { ...patch, updatedAt: Date.now() })
  const range = (r: [number, number] | null): string => (r ? `${r[0]}–${r[1]}` : '—')
  const busy = filling.includes(school.id)

  const sat = effective(d.best.SAT)
  return (
    <SidePanel
      open
      width={500}
      onClose={onClose}
      title={school.name}
      meta={[i?.location, school.country].filter(Boolean).join(' · ')}
      actions={
        <Button
          variant="danger"
          size="sm"
          icon={Trash2}
          onClick={async () => {
            await db.schools.delete(school.id)
            onClose()
          }}
        >
          {t('common.delete')}
        </Button>
      }
    >
      <div className="space-y-7">
        <StatRow className="border-b border-line pb-4">
          <StatTile compact label={t('adm.acceptance')} value={i?.acceptanceRate !== null && i?.acceptanceRate !== undefined ? `${i.acceptanceRate}%` : '—'} />
          <StatTile compact label={t('adm.satRange')} value={i?.satMid50 ? `${i.satMid50[0]}–${i.satMid50[1]}` : i?.testPolicy === 'blind' ? t('adm.policy.blind') : '—'}>
            {i?.satMid50 && i.testPolicy !== 'blind' ? (
              <>
                <RangeBar lo={i.satMid50[0]} hi={i.satMid50[1]} value={sat} min={Math.min(i.satMid50[0], sat ?? 9999) - 120} max={1600} />
                <div className="mt-1.5 text-meta text-fg-3">{sat ? t('adm.yourScore', { n: sat }) : t('adm.noSatYet')}</div>
              </>
            ) : null}
          </StatTile>
          <StatTile compact label={school.round ? `${t('adm.deadline')} · ${school.round}` : t('adm.deadline')} value={school.deadline ? monthDay(new Date(school.deadline + 'T00:00:00')) : '—'} sub={school.deadline ? school.deadline.slice(0, 4) : undefined}>
            {school.deadline && (
              <div className="mt-1.5">
                <CountdownTag date={school.deadline} />
              </div>
            )}
          </StatTile>
        </StatRow>

        <section>
          <SectionLabel icon={Gauge}>{t('adm.bandTitle')}</SectionLabel>
          <div className="mt-1 flex items-center justify-between gap-3">
            <BandTag band={school.band} />
            <Select
              value={school.bandSource === 'user' ? school.band ?? '' : 'auto'}
              onChange={(e) => {
                const v = e.target.value
                if (v === 'auto') set({ band: why?.band ?? school.band, bandSource: why ? 'rule' : school.bandSource })
                else set({ band: v as Band, bandSource: 'user' })
              }}
              className="w-32"
            >
              <option value="auto">{t('adm.bandAuto')}</option>
              <option value="reach">{t('adm.band.reach')}</option>
              <option value="target">{t('adm.band.target')}</option>
              <option value="likely">{t('adm.band.likely')}</option>
            </Select>
          </div>
          <p className="mt-2 text-sm text-fg-2">
            {school.bandSource === 'user'
              ? t('adm.bandManual')
              : school.bandSource === 'ai' && !why
                ? t('adm.bandFromAi')
                : why
                  ? t(`adm.bandWhy.${why.why}`, why.params)
                  : t('adm.bandNoData')}
          </p>
          {why?.lowConfidence && school.bandSource !== 'user' && <p className="mt-1 text-meta text-warn">{t('adm.lowConfidence')}</p>}
        </section>

        <section>
          <SectionLabel
            icon={Target}
            action={
              <Button
                variant="ghost"
                size="sm"
                icon={Sparkles}
                loading={gapBusy}
                onClick={async () => {
                  setGapBusy(true)
                  try {
                    const r = await chatJson(gapMessages(d.summary, school), gapSchema, 0.3)
                    await set({ gap: JSON.stringify(r) })
                  } catch (e) {
                    notify(errorText(e), 'error')
                  } finally {
                    setGapBusy(false)
                  }
                }}
              >
                {school.gap ? t('adm.regenerate') : t('adm.analyze')}
              </Button>
            }
          >
            {t('adm.gap')}
          </SectionLabel>
          <GapView raw={school.gap} />
        </section>

        <section>
          <SectionLabel icon={ClipboardList}>{t('adm.application')}</SectionLabel>
          <div className="mt-1 divide-y divide-line border-y border-line">
            <Field label={t('adm.round')}>
              <Select
                value={school.round ?? ''}
                onChange={(e) => {
                  const r = i?.rounds.find((x) => x.round === e.target.value)
                  set({ round: e.target.value || null, deadline: r?.deadline ?? school.deadline })
                }}
                className="w-40"
              >
                <option value="">—</option>
                {(i?.rounds ?? []).map((r) => (
                  <option key={r.round} value={r.round}>
                    {r.round}
                    {r.deadline ? ` · ${dayLabel(r.deadline)}` : ''}
                  </option>
                ))}
                {school.round && !i?.rounds.some((r) => r.round === school.round) && <option value={school.round}>{school.round}</option>}
              </Select>
            </Field>
            <Field label={t('adm.deadline')}>
              <Input type="date" value={school.deadline ?? ''} onChange={(e) => set({ deadline: e.target.value || null })} className="w-40" />
            </Field>
            <Field label={t('adm.status')}>
              <Select value={school.status} onChange={(e) => set({ status: e.target.value as AppStatus })} className="w-40">
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {t(`adm.statusName.${s}`)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </section>

        <section>
          <SectionLabel icon={Database} action={<SourceTag info={i} />}>
            {t('adm.schoolData')}
          </SectionLabel>
          {busy && !i ? (
            <p className="flex items-center gap-2 py-3 text-sm text-fg-3">
              <Spinner /> {t('adm.filling')}
            </p>
          ) : (
            <div className="mt-1 divide-y divide-line border-y border-line text-sm">
              {[
                [t('adm.actRange'), range(i?.actMid50 ?? null)],
                [t('adm.englishMin'), [i?.toeflMin ? `TOEFL ${i.toeflMin}` : '', i?.ieltsMin ? `IELTS ${i.ieltsMin}` : ''].filter(Boolean).join(' · ') || '—'],
                [t('adm.testPolicy'), i?.testPolicy ? t(`adm.policy.${i.testPolicy}`) : '—'],
                [t('adm.essays'), i?.essays ?? '—'],
                [t('adm.recs'), i?.recommendations ?? '—'],
                [t('adm.interview'), i?.interview ?? '—']
              ].map(([k, v]) => (
                <div key={k} className="flex gap-4 py-2">
                  <span className="w-24 shrink-0 text-fg-3">{k}</span>
                  <span className="selectable min-w-0 flex-1">{v}</span>
                </div>
              ))}
            </div>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Button size="sm" icon={FileText} onClick={() => onPaste(school)}>
              {t('adm.pasteVerify')}
            </Button>
            <Button size="sm" variant="ghost" icon={RefreshCw} loading={busy} onClick={() => fillSchool(school.id).catch((e) => notify(errorText(e), 'error'))}>
              {i ? t('adm.refill') : t('adm.fill')}
            </Button>
            {i?.url && (
              <Button size="sm" variant="ghost" icon={ExternalLink} onClick={() => window.api.app.openExternal(i.url!)}>
                {t('adm.officialSite')}
              </Button>
            )}
            {i?.source !== 'verified' && <InfoTip text={t('adm.estimateNote')} />}
          </div>
        </section>

        <section>
          <SectionLabel icon={StickyNote}>{t('tasks.note')}</SectionLabel>
          <Textarea rows={4} defaultValue={school.notes} key={school.id} onBlur={(e) => set({ notes: e.target.value })} className="mt-1" />
        </section>
      </div>
    </SidePanel>
  )
}

/** Strengths / gaps / next steps; falls back to Markdown for analyses saved before structuring. */
function GapView({ raw }: { raw?: string }): ReactNode {
  const { t } = useTranslation()
  const { data, text } = readStored(raw ?? null, gapSchema)
  if (!data && !text) return <p className="mt-1 text-sm text-fg-3">{t('adm.gapHint')}</p>
  if (!data) return <Markdown text={text!} className="mt-1" />
  const block = (icon: LucideIcon, tone: Tone, title: string, items: string[]): ReactNode => (
    <div>
      <div className="mb-1 flex items-center gap-1.5 text-meta font-medium" style={{ color: toneText(tone) }}>
        <Icon icon={icon} size={13} />
        {title}
      </div>
      <ul className="space-y-1">
        {items.map((x) => (
          <li key={x} className="selectable flex gap-2 text-sm leading-relaxed text-fg">
            <span className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-fg-3" />
            {x}
          </li>
        ))}
      </ul>
    </div>
  )
  return (
    <div className="mt-2 space-y-4">
      {block(Check, 'ok', t('adm.strengths'), data.strengths)}
      {block(AlertTriangle, 'warn', t('adm.gaps'), data.gaps)}
      {block(ArrowRight, 'accent', t('adm.nextSteps'), data.next)}
    </div>
  )
}

export function Schools({ d }: { d: AdmissionsData }): ReactNode {
  const { t } = useTranslation()
  const filling = useFilling((s) => s.ids)
  const [openId, setOpenId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [recommending, setRecommending] = useState(false)
  const [pasting, setPasting] = useState<School | null>(null)
  const b = balance(d.schools)
  const order: Record<string, number> = { reach: 0, target: 1, likely: 2 }
  const list = [...d.schools].sort((x, y) => (order[x.band ?? ''] ?? 3) - (order[y.band ?? ''] ?? 3) || (x.deadline ?? '9').localeCompare(y.deadline ?? '9'))
  const open = openId ? d.schools.find((s) => s.id === openId) ?? null : null
  const th = 'h-9 text-left text-meta font-medium text-fg-3'

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-sm">
          <span className="text-fg-2">{t('adm.schoolsN', { count: d.schools.length })}</span>
          {(['reach', 'target', 'likely'] as const).map((band) => (
            <span key={band} className="flex items-center gap-1.5">
              <BandTag band={band} />
              <span className="font-medium tabular">{b[band]}</span>
            </span>
          ))}
          {b.advice !== 'ok' && d.schools.length > 0 && <span className="text-warn">{t(`adm.advice.${b.advice}`)}</span>}
        </div>
        <div className="flex gap-2">
          <Button icon={Plus} onClick={() => setAdding(true)}>
            {t('adm.addSchool')}
          </Button>
          <Button variant="primary" icon={Sparkles} onClick={() => setRecommending(true)}>
            {t('adm.recommend')}
          </Button>
        </div>
      </div>
      {list.length ? (
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-line">
              <th className={th}>{t('adm.school')}</th>
              <th className={cx(th, 'w-24')}>
                <span className="flex items-center gap-1">
                  {t('adm.bandTitle')}
                  <InfoTip text={t('adm.bandRuleNote')} />
                </span>
              </th>
              <th className={cx(th, 'w-16')}>{t('adm.round')}</th>
              <th className={cx(th, 'w-44')}>{t('adm.deadline')}</th>
              <th className={cx(th, 'w-24')}>{t('adm.testPolicy')}</th>
              <th className={cx(th, 'w-24')}>{t('adm.status')}</th>
              <th className={cx(th, 'w-12 text-right')}>{t('adm.data')}</th>
            </tr>
          </thead>
          <tbody>
            {list.map((s) => (
              <tr key={s.id} onClick={() => setOpenId(s.id)} className="border-b border-line hover:bg-hover">
                <td className="py-2.5 pr-3">
                  <div className="truncate font-medium">{s.name}</div>
                  <div className="text-meta text-fg-3">{s.info?.location ?? ''}</div>
                </td>
                <td>
                  <BandTag band={s.band} />
                </td>
                <td className="text-fg-2">{s.round ?? '—'}</td>
                <td>
                  {s.deadline ? (
                    <span className="flex items-center gap-2">
                      <span className="text-fg-2 tabular">{dayLabel(s.deadline)}</span>
                      {differenceInCalendarDays(new Date(`${s.deadline}T00:00:00`), new Date()) <= 60 && <CountdownTag date={s.deadline} />}
                    </span>
                  ) : (
                    <span className="text-fg-3">—</span>
                  )}
                </td>
                <td className="text-fg-2">{s.info?.testPolicy ? t(`adm.policy.${s.info.testPolicy}`) : '—'}</td>
                <td className={cx(s.status === 'admitted' ? 'text-ok' : s.status === 'rejected' ? 'text-fg-3' : 'text-fg-2')}>{t(`adm.statusName.${s.status}`)}</td>
                <td className="text-right">
                  {filling.includes(s.id) ? (
                    <Spinner className="ml-auto text-fg-3" />
                  ) : (
                    <span className="inline-flex justify-end">
                      <SourceIcon info={s.info} />
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="py-14 text-center">
          <p className="text-sm text-fg-3">{t('adm.noSchools')}</p>
          <div className="mt-4 flex justify-center gap-2">
            <Button icon={Plus} onClick={() => setAdding(true)}>
              {t('adm.addSchool')}
            </Button>
            <Button variant="primary" icon={Sparkles} onClick={() => setRecommending(true)}>
              {t('adm.recommend')}
            </Button>
          </div>
        </div>
      )}

      <SchoolPanel school={open} d={d} onClose={() => setOpenId(null)} onPaste={setPasting} />
      <AddSchoolDialog open={adding} onClose={() => setAdding(false)} />
      <RecommendDialog open={recommending} onClose={() => setRecommending(false)} d={d} />
      <PasteDialog school={pasting} onClose={() => setPasting(null)} d={d} />
    </div>
  )
}
