import { ArrowUp, Check, Plus, Sparkles, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { create } from 'zustand'
import type { ChatMessage } from '@shared/types'
import { Markdown } from '../../components/Markdown'
import { Tag } from '../../components/kit'
import { Button, CourseDot, cx, Icon, IconButton } from '../../components/ui'
import { acceptProposal, runAgent, type Proposal } from '../../lib/agent'
import { errorText } from '../../lib/ai'
import { dayLabel, dueLabel, monthDay, time, weekdayShort } from '../../lib/dates'
import { useCourseMap, useKV } from '../../lib/hooks'
import { useUI } from '../../lib/store'

type Item =
  | { kind: 'user'; text: string }
  | { kind: 'assistant'; text: string; tools: string[] }
  | { kind: 'proposal'; proposal: Proposal }
  | { kind: 'error'; text: string }

interface ChatState {
  items: Item[]
  history: ChatMessage[]
  set: (p: Partial<Omit<ChatState, 'set'>>) => void
}

// Conversation survives closing the panel for the rest of the session.
const useChat = create<ChatState>((set) => ({ items: [], history: [], set: (p) => set(p) }))

interface Row {
  title: string
  meta: string
  color: number | null
}

function proposalRows(p: Proposal, courseName: (id: string | null) => { name: string; color: number } | undefined, t: (k: string) => string): Row[] {
  switch (p.kind) {
    case 'tasks':
      return p.items.map((it) => {
        const c = courseName(it.courseId)
        return { title: it.title, meta: [c?.name, dueLabel(it.due)].filter(Boolean).join(' · '), color: c?.color ?? null }
      })
    case 'blocks':
      return p.items.map((it) => {
        const c = courseName(it.courseId)
        const s = new Date(it.start)
        return { title: it.title, meta: [c?.name, `${weekdayShort(s)} ${monthDay(s)} ${time(s)}–${time(new Date(it.end))}`].filter(Boolean).join(' · '), color: c?.color ?? null }
      })
    case 'schools':
      return p.items.map((it) => ({ title: it.name, meta: `${t(`adm.band.${it.band}`)} · ${it.reason}`, color: null }))
    case 'milestones':
      return p.items.map((it) => ({ title: it.title, meta: [dayLabel(it.date), t(`adm.kind.${it.kind}`), it.school].filter(Boolean).join(' · '), color: null }))
  }
}

const HEAD: Record<Proposal['kind'], string> = {
  tasks: 'assistant.proposeTasks',
  blocks: 'assistant.proposeBlocks',
  schools: 'assistant.proposeSchools',
  milestones: 'assistant.proposeMilestones'
}

const ACCEPT: Record<Proposal['kind'], string> = {
  tasks: 'assistant.addTasks',
  blocks: 'assistant.addBlocks',
  schools: 'assistant.addSchools',
  milestones: 'assistant.addMilestones'
}

function ProposalCard({ p, onChange }: { p: Proposal; onChange: (status: Proposal['status']) => void }): ReactNode {
  const { t } = useTranslation()
  const courses = useCourseMap()
  const courseName = (id: string | null): { name: string; color: number } | undefined => {
    const c = id ? courses.get(id) : undefined
    return c ? { name: c.displayName, color: c.color } : undefined
  }
  const rows = proposalRows(p, courseName, t)
  return (
    <div className="rounded-md border border-l-2 border-line border-l-accent bg-raised">
      <div className="flex items-center gap-1.5 border-b border-line px-3 py-2 text-meta font-medium text-fg-2">
        <Icon icon={Sparkles} size={12} className="text-accent" />
        {t(HEAD[p.kind], { count: rows.length })}
      </div>
      <div className="px-3 py-1.5">
        {rows.map((r, i) => (
          <div key={i} className="flex items-start gap-2 py-1.5 text-sm">
            <span className="mt-[7px]">
              {r.color !== null ? <CourseDot color={r.color} className="h-1.5 w-1.5" /> : <span className="block h-1.5 w-1.5 rounded-full bg-fg-3" />}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-fg">{r.title}</div>
              <div className="text-meta text-fg-3">{r.meta}</div>
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2 border-t border-line px-3 py-2">
        {p.status === 'pending' ? (
          <>
            <Button
              size="sm"
              variant="primary"
              icon={Check}
              onClick={async () => {
                await acceptProposal(p)
                onChange('accepted')
              }}
            >
              {t(ACCEPT[p.kind])}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => onChange('dismissed')}>
              {t('assistant.dismiss')}
            </Button>
          </>
        ) : (
          <span className={cx('text-meta', p.status === 'accepted' ? 'text-ok' : 'text-fg-3')}>
            {p.status === 'accepted' ? t('assistant.accepted') : t('assistant.dismissed')}
          </span>
        )}
      </div>
    </div>
  )
}

export function AssistantPanel(): ReactNode {
  const { t } = useTranslation()
  const { setAssistant, assistantDraft, go } = useUI()
  const name = useKV('profileName', '')
  const { items, set } = useChat()
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [step, setStep] = useState<string | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' })
  }, [items, step])

  useEffect(() => inputRef.current?.focus(), [])

  const send = async (text: string): Promise<void> => {
    const v = text.trim()
    if (!v || busy) return
    setInput('')
    setBusy(true)
    const base = useChat.getState()
    set({ items: [...base.items, { kind: 'user', text: v }] })
    try {
      const turn = await runAgent([...base.history, { role: 'user', content: v }], name, (tool) => setStep(tool))
      const cur = useChat.getState()
      set({
        history: turn.messages,
        items: [
          ...cur.items,
          { kind: 'assistant', text: turn.reply, tools: [...new Set(turn.tools.filter((x) => !x.startsWith('propose')))] },
          ...turn.proposals.map((p) => ({ kind: 'proposal' as const, proposal: p }))
        ]
      })
    } catch (e) {
      set({ items: [...useChat.getState().items, { kind: 'error', text: errorText(e) }] })
    } finally {
      setBusy(false)
      setStep(null)
    }
  }

  useEffect(() => {
    if (assistantDraft) {
      useUI.setState({ assistantDraft: null })
      send(assistantDraft)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assistantDraft])

  const updateProposal = (idx: number, status: Proposal['status']): void => {
    set({
      items: useChat.getState().items.map((it, i) => (i === idx && it.kind === 'proposal' ? { ...it, proposal: { ...it.proposal, status } } : it))
    })
  }

  const suggestions = [t('assistant.s1'), t('assistant.s2'), t('assistant.s3')]

  return (
    <aside className="anim-panel flex w-[400px] shrink-0 flex-col border-l border-line bg-bg">
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-line pr-2 pl-4">
        <span className="flex items-center gap-2 text-sm font-medium">
          <Icon icon={Sparkles} size={15} className="text-accent" />
          Scholar AI
        </span>
        <div className="flex items-center gap-0.5">
          <IconButton icon={Plus} label={t('assistant.newChat')} onClick={() => set({ items: [], history: [] })} disabled={busy} />
          <IconButton icon={X} label={t('common.close')} onClick={() => setAssistant(false)} />
        </div>
      </div>

      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
        {items.length === 0 ? (
          <div className="pt-10">
            <p className="font-serif text-h2 font-medium text-fg">{t('assistant.emptyTitle')}</p>
            <p className="mt-2 text-sm text-fg-3">{t('assistant.emptyHint')}</p>
            <div className="mt-6 space-y-1">
              {suggestions.map((s) => (
                <button key={s} onClick={() => send(s)} className="-mx-2 block w-[calc(100%+16px)] rounded-md px-2 py-2 text-left text-sm text-fg-2 hover:bg-hover hover:text-fg">
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {items.map((it, i) => {
              if (it.kind === 'user')
                return (
                  <div key={i} className="selectable ml-8 rounded-md bg-hover px-3 py-2 text-sm whitespace-pre-wrap">
                    {it.text}
                  </div>
                )
              if (it.kind === 'assistant')
                return (
                  <div key={i}>
                    {it.tools.length > 0 && (
                      <div className="mb-2 flex flex-wrap items-center gap-1">
                        <span className="mr-0.5 text-meta text-fg-3">{t('assistant.lookedAt')}</span>
                        {it.tools.map((x) => (
                          <Tag key={x}>{t(`assistant.tool.${x}`)}</Tag>
                        ))}
                      </div>
                    )}
                    <Markdown text={it.text} className="prose-compact" />
                  </div>
                )
              if (it.kind === 'proposal') return <ProposalCard key={i} p={it.proposal} onChange={(s) => {
                updateProposal(i, s)
                if (s !== 'accepted') return
                if (it.proposal.kind === 'blocks') go({ page: 'planner' })
                if (it.proposal.kind === 'schools') go({ page: 'admissions', view: 'schools' })
                if (it.proposal.kind === 'milestones') go({ page: 'admissions', view: 'roadmap' })
              }} />
              return (
                <p key={i} className="text-sm text-bad">
                  {it.text}
                </p>
              )
            })}
            {busy && (
              <p className="anim-pulse text-sm text-fg-3">{step ? t('assistant.usingTool', { tool: t(`assistant.tool.${step}`) }) : t('ai.thinking')}</p>
            )}
          </div>
        )}
      </div>

      <div className="shrink-0 p-3">
        <div className="rounded-md border border-line-strong bg-raised focus-within:border-accent">
          <textarea
            ref={inputRef}
            value={input}
            rows={2}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                send(input)
              }
            }}
            placeholder={t('assistant.placeholder')}
            className="selectable block max-h-40 w-full resize-none bg-transparent px-3 pt-2.5 text-sm outline-none placeholder:text-fg-3 focus-visible:outline-none"
            style={{ fieldSizing: 'content' } as React.CSSProperties}
          />
          <div className="flex items-center justify-between px-2 pb-2">
            <span className="pl-1 text-[11px] text-fg-3">{t('assistant.footer')}</span>
            <button
              onClick={() => send(input)}
              disabled={!input.trim() || busy}
              aria-label={t('assistant.send')}
              className="flex h-7 w-7 items-center justify-center rounded-md bg-accent text-accent-fg disabled:bg-active disabled:text-fg-3"
            >
              <Icon icon={ArrowUp} size={15} />
            </button>
          </div>
        </div>
      </div>
    </aside>
  )
}
