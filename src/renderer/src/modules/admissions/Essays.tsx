import { Ban, ChevronRight, Compass, Eye, Footprints, Lightbulb, ListChecks, MessageSquareText, Plus, Route, Trash2 } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Markdown } from '../../components/Markdown'
import { Button, cx, Dialog, Icon, Input, SectionLabel, Select, Spinner, Tabs, TaskCheck, Textarea } from '../../components/ui'
import { chatJson, errorText, stream } from '../../lib/ai'
import { COMMON_APP_PROMPTS, COMMON_APP_WORDS } from '../../lib/admissionsData'
import { essayFeedbackMessages, essayIdeasMessages, essayIdeasSchema } from '../../lib/admissionsPrompts'
import { readStored } from '../../lib/structured'
import { Tag } from '../../components/kit'
import { db, uid, type Essay } from '../../lib/db'
import { relativeTime } from '../../lib/dates'
import { useUI } from '../../lib/store'
import type { AdmissionsData } from './useAdmissions'

const words = (s: string): number => s.trim().split(/\s+/).filter(Boolean).length

function NewEssayDialog({ open, onClose, onCreated, d }: { open: boolean; onClose: () => void; onCreated: (id: string) => void; d: AdmissionsData }): ReactNode {
  const { t } = useTranslation()
  const [kind, setKind] = useState('ca-1')
  const [schoolId, setSchoolId] = useState('')
  const [prompt, setPrompt] = useState('')
  const [limit, setLimit] = useState('')
  const isCa = kind.startsWith('ca-')
  const create = async (): Promise<void> => {
    const id = uid()
    const n = Number(kind.slice(3))
    const school = d.schools.find((s) => s.id === schoolId)
    await db.essays.add({
      id,
      schoolId: isCa ? null : schoolId || null,
      title: isCa ? t('adm.caEssay', { n }) : t('adm.supplementOf', { school: school?.name ?? '' }),
      prompt: isCa ? COMMON_APP_PROMPTS[n - 1] : prompt.trim(),
      wordLimit: isCa ? COMMON_APP_WORDS : limit ? Number(limit) : null,
      draft: '',
      status: 'idea',
      createdAt: Date.now(),
      updatedAt: Date.now()
    })
    onCreated(id)
    onClose()
  }
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('adm.newEssay')}
      width={560}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" onClick={create} disabled={!isCa && (!schoolId || !prompt.trim())}>
            {t('common.add')}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Select value={kind} onChange={(e) => setKind(e.target.value)}>
          <optgroup label="Common App">
            {COMMON_APP_PROMPTS.map((p, i) => (
              <option key={i} value={`ca-${i + 1}`}>
                {i + 1}. {p.slice(0, 70)}…
              </option>
            ))}
          </optgroup>
          <option value="sup">{t('adm.supplement')}</option>
        </Select>
        {isCa ? (
          <p className="text-sm text-fg-2">{COMMON_APP_PROMPTS[Number(kind.slice(3)) - 1]}</p>
        ) : (
          <>
            <Select value={schoolId} onChange={(e) => setSchoolId(e.target.value)}>
              <option value="">{t('adm.chooseSchool')}</option>
              {d.schools.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
            <Textarea rows={3} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder={t('adm.promptPlaceholder')} />
            <Input type="number" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder={t('adm.wordLimit')} />
          </>
        )}
        <p className="text-meta text-fg-3">{t('adm.caPromptNote')}</p>
      </div>
    </Dialog>
  )
}

/** Angles, reflection checklist, structure and pitfalls; older Markdown ideas still render. */
function IdeasView({ essay, onCheck }: { essay: Essay; onCheck: (checked: number[]) => void }): ReactNode {
  const { t } = useTranslation()
  const { data, text } = readStored(essay.ideas ?? null, essayIdeasSchema)
  if (!data && !text) return <p className="text-sm text-fg-3">{t('adm.ideasEmpty')}</p>
  if (!data) return <Markdown text={text!} />
  const checked = new Set(essay.ideasChecked ?? [])
  return (
    <div className="space-y-7">
      <section>
        <SectionLabel icon={Compass} count={data.angles.length}>
          {t('adm.angles')}
        </SectionLabel>
        <div className="mt-2 space-y-2">
          {data.angles.map((a, i) => (
            <div key={i} className="rounded-md border border-line px-4 py-3">
              <div className="flex items-baseline gap-2">
                <span className="text-sm text-fg-3 tabular">{i + 1}</span>
                <span className="selectable text-base font-medium">{a.title}</span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 pl-5 text-sm">
                <span className="flex items-center gap-1.5">
                  <Tag icon={Footprints}>{t('adm.basedOn')}</Tag>
                  <span className="selectable text-fg-2">{a.experience}</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <Tag icon={Eye}>{t('adm.shows')}</Tag>
                  <span className="selectable text-fg-2">{a.shows}</span>
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <SectionLabel icon={ListChecks} count={data.questions.length}>
          {t('adm.reflect')}
          <span className="ml-2 text-meta font-normal text-fg-3 tabular">{t('adm.answeredN', { n: checked.size, total: data.questions.length })}</span>
        </SectionLabel>
        <div className="mt-1">
          {data.questions.map((q, i) => (
            <label key={i} className="-mx-2 flex cursor-pointer items-start gap-3 rounded-md px-2 py-1.5 hover:bg-hover">
              <span className="pt-[3px]">
                <TaskCheck
                  checked={checked.has(i)}
                  label={q}
                  onChange={() => {
                    const next = new Set(checked)
                    if (next.has(i)) next.delete(i)
                    else next.add(i)
                    onCheck([...next])
                  }}
                />
              </span>
              <span className={cx('selectable text-sm leading-relaxed', checked.has(i) ? 'text-fg-3 line-through decoration-fg-3/50' : 'text-fg')}>{q}</span>
            </label>
          ))}
        </div>
      </section>

      <section>
        <SectionLabel icon={Route}>{t('adm.structureToTry')}</SectionLabel>
        <ol className="mt-2 flex flex-wrap items-center gap-1.5">
          {data.structure.map((s, i) => (
            <li key={i} className="flex items-center gap-1.5">
              <span className="flex items-center gap-1.5 rounded-sm bg-sunken px-2 py-1 text-sm">
                <span className="text-meta text-fg-3 tabular">{i + 1}</span>
                {s}
              </span>
              {i < data.structure.length - 1 && <Icon icon={ChevronRight} size={13} className="text-fg-3" />}
            </li>
          ))}
        </ol>
      </section>

      {data.avoid.length > 0 && (
        <section>
          <SectionLabel icon={Ban}>{t('adm.avoid')}</SectionLabel>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {data.avoid.map((a) => (
              <Tag key={a} tone="warn">
                {a}
              </Tag>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function EssayEditor({ essay, d }: { essay: Essay; d: AdmissionsData }): ReactNode {
  const { t } = useTranslation()
  const { notify } = useUI()
  const [draft, setDraft] = useState(essay.draft)
  const [tab, setTab] = useState<'ideas' | 'feedback'>(essay.feedback && !essay.ideas ? 'feedback' : 'ideas')
  const [live, setLive] = useState<string | null>(null)
  const [busy, setBusy] = useState<'ideas' | 'feedback' | null>(null)
  useEffect(() => setDraft(essay.draft), [essay.id, essay.draft])
  const school = essay.schoolId ? d.schools.find((s) => s.id === essay.schoolId)?.name ?? null : null
  const n = words(draft)

  const save = (patch: Partial<Essay>): Promise<number> => db.essays.update(essay.id, { ...patch, updatedAt: Date.now() })

  const ask = async (kind: 'ideas' | 'feedback'): Promise<void> => {
    setTab(kind)
    setBusy(kind)
    setLive('')
    try {
      if (kind === 'ideas') {
        const r = await chatJson(essayIdeasMessages(essay.prompt, d.summary, school), essayIdeasSchema, 0.6)
        await save({ ideas: JSON.stringify(r), ideasChecked: [] })
      } else {
        const text = await stream({ messages: essayFeedbackMessages(essay.prompt, draft, essay.wordLimit), temperature: 0.6 }, setLive)
        await save({ feedback: text })
      }
    } catch (e) {
      notify(errorText(e), 'error')
    } finally {
      setBusy(null)
      setLive(null)
    }
  }

  const feedbackShown = busy === 'feedback' && live !== null ? live : essay.feedback

  return (
    <div className="min-w-0">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-h2 font-semibold">{essay.title}</h3>
          <p className="selectable mt-1 text-sm text-fg-2">{essay.prompt}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Select value={essay.status} onChange={(e) => save({ status: e.target.value as Essay['status'] })} className="w-28">
            {(['idea', 'draft', 'revising', 'final'] as const).map((s) => (
              <option key={s} value={s}>
                {t(`adm.essayStatus.${s}`)}
              </option>
            ))}
          </Select>
          <Button
            variant="danger"
            size="sm"
            icon={Trash2}
            onClick={() => db.essays.delete(essay.id)}
            aria-label={t('common.delete')}
          />
        </div>
      </div>

      <div className="mt-5">
        <div className="mb-1 flex items-center justify-between text-meta text-fg-3">
          <span>{t('adm.yourDraft')}</span>
          <span className={cx('tabular', essay.wordLimit && n > essay.wordLimit && 'text-bad')}>
            {essay.wordLimit ? t('adm.wordsOf', { n, max: essay.wordLimit }) : t('adm.wordsN', { n })}
          </span>
        </div>
        <Textarea
          rows={14}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => draft !== essay.draft && save({ draft, status: essay.status === 'idea' && draft.trim() ? 'draft' : essay.status })}
          placeholder={t('adm.draftPlaceholder')}
          className="text-body leading-relaxed"
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button icon={Lightbulb} onClick={() => ask('ideas')} loading={busy === 'ideas'}>
          {essay.ideas ? t('adm.ideasAgain') : t('adm.ideas')}
        </Button>
        <Button icon={MessageSquareText} onClick={() => ask('feedback')} loading={busy === 'feedback'} disabled={n < 50}>
          {t('adm.feedback')}
        </Button>
        <span className="text-meta text-fg-3">{t('adm.noGhostwriting')}</span>
      </div>

      {(essay.ideas || essay.feedback || busy) && (
        <div className="mt-6">
          <Tabs
            value={tab}
            onChange={setTab}
            items={[
              { value: 'ideas', label: t('adm.ideasTab') },
              { value: 'feedback', label: t('adm.feedbackTab') }
            ]}
          />
          <div className="mt-4">
            {tab === 'ideas' ? (
              busy === 'ideas' ? (
                <p className="flex items-center gap-2 text-sm text-fg-3">
                  <Spinner /> {t('ai.thinking')}
                </p>
              ) : (
                <IdeasView essay={essay} onCheck={(ideasChecked) => save({ ideasChecked })} />
              )
            ) : feedbackShown ? (
              <Markdown text={feedbackShown} />
            ) : busy === 'feedback' ? (
              <p className="flex items-center gap-2 text-sm text-fg-3">
                <Spinner /> {t('ai.thinking')}
              </p>
            ) : (
              <p className="text-sm text-fg-3">{t('adm.feedbackEmpty')}</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export function Essays({ d }: { d: AdmissionsData }): ReactNode {
  const { t } = useTranslation()
  const [openId, setOpenId] = useState<string | null>(d.essays[0]?.id ?? null)
  const [creating, setCreating] = useState(false)
  const essay = d.essays.find((e) => e.id === openId) ?? d.essays[0]
  return (
    <div className="grid grid-cols-[220px_minmax(0,1fr)] gap-10">
      <aside>
        <SectionLabel action={<Button variant="ghost" size="sm" icon={Plus} onClick={() => setCreating(true)}>{t('common.add')}</Button>}>
          {t('adm.essayList')}
        </SectionLabel>
        <div className="mt-1 space-y-px">
          {d.essays.map((e) => (
            <button key={e.id} onClick={() => setOpenId(e.id)} className={cx('flex w-full flex-col rounded-md px-2 py-1.5 text-left', essay?.id === e.id ? 'bg-active' : 'hover:bg-hover')}>
              <span className="truncate text-sm">{e.title}</span>
              <span className="text-meta text-fg-3">
                {t(`adm.essayStatus.${e.status}`)} · {relativeTime(e.updatedAt)}
              </span>
            </button>
          ))}
          {!d.essays.length && <p className="px-2 py-2 text-sm text-fg-3">{t('adm.noEssays')}</p>}
        </div>
      </aside>
      {essay ? <EssayEditor key={essay.id} essay={essay} d={d} /> : <p className="py-10 text-sm text-fg-3">{t('adm.pickEssay')}</p>}
      <NewEssayDialog open={creating} onClose={() => setCreating(false)} onCreated={setOpenId} d={d} />
    </div>
  )
}
