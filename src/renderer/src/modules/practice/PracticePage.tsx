import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Check, MoreHorizontal, RotateCcw, Sparkles, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Tag, type Tone } from '../../components/kit'
import { Page } from '../../components/Page'
import { Button, CourseDot, cx, Empty, Icon, Menu, Spinner, Switch, Tabs } from '../../components/ui'
import { chatJson, errorText } from '../../lib/ai'
import { relativeTime } from '../../lib/dates'
import { db, uid, type Mistake, type Quiz } from '../../lib/db'
import { useCourseMap } from '../../lib/hooks'
import { mistakeMessages, mistakeSchema } from '../../lib/prompts'
import { useUI } from '../../lib/store'
import { QuizGenDialog } from '../notes/QuizGenDialog'

const letter = (i: number): string => String.fromCharCode(65 + i)

const CAUSE_TONE: Record<NonNullable<Mistake['cause']>, Tone> = { concept: 'bad', misread: 'warn', calculation: 'info', memory: 'neutral', careless: 'neutral' }

async function analyze(m: Mistake, courseName: string | null): Promise<void> {
  const r = await chatJson(mistakeMessages(m.question, m.chosen, courseName), mistakeSchema)
  await db.mistakes.update(m.id, { cause: r.cause, analysis: r.analysis, topic: r.topic || m.topic })
}

function QuizPlayer({ quiz }: { quiz: Quiz }): ReactNode {
  const { t } = useTranslation()
  const { go, notify } = useUI()
  const courseMap = useCourseMap()
  const course = quiz.courseId ? courseMap.get(quiz.courseId) : undefined
  const [i, setI] = useState(0)
  const [answers, setAnswers] = useState<(number | null)[]>(() => quiz.questions.map(() => null))
  const [revealed, setRevealed] = useState(false)
  const [finished, setFinished] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const q = quiz.questions[i]
  const picked = answers[i]

  const finish = async (): Promise<void> => {
    const correct = quiz.questions.filter((x, k) => answers[k] === x.answer).length
    await db.attempts.add({ id: uid(), quizId: quiz.id, answers, correct, total: quiz.questions.length, createdAt: Date.now() })
    const wrong: Mistake[] = quiz.questions
      .map((x, k) => ({ x, k }))
      .filter(({ x, k }) => answers[k] !== null && answers[k] !== x.answer)
      .map(({ x, k }) => ({
        id: uid(),
        courseId: quiz.courseId,
        quizId: quiz.id,
        question: x,
        chosen: answers[k]!,
        topic: x.topic,
        resolved: false,
        createdAt: Date.now()
      }))
    await db.mistakes.bulkAdd(wrong)
    setFinished(true)
    if (wrong.length) {
      setAnalyzing(true)
      try {
        for (const m of wrong) await analyze(m, course?.baseName ?? null)
      } catch (e) {
        notify(errorText(e), 'error')
      } finally {
        setAnalyzing(false)
      }
    }
  }

  // Keyboard: 1–4 or A–D to choose, Enter to check / continue.
  useEffect(() => {
    if (finished) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if ((e.target as HTMLElement | null)?.closest?.('input,textarea,[contenteditable="true"],[role="dialog"]')) return
      const k = e.key.toLowerCase()
      const idx = '1234'.includes(k) ? '1234'.indexOf(k) : 'abcd'.includes(k) && k.length === 1 ? 'abcd'.indexOf(k) : -1
      if (!revealed && idx >= 0 && idx < q.choices.length) {
        setAnswers((a) => a.map((x, j) => (j === i ? idx : x)))
      } else if (e.key === 'Enter') {
        e.preventDefault()
        if (!revealed) {
          if (picked !== null) setRevealed(true)
        } else if (i < quiz.questions.length - 1) {
          setI(i + 1)
          setRevealed(false)
        } else finish()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished, revealed, picked, i, q, quiz.questions.length])

  if (finished) {
    const correct = quiz.questions.filter((x, k) => answers[k] === x.answer).length
    return (
      <Page width="read" title={quiz.title} meta={course?.displayName}>
        <div className="mb-8 flex items-baseline gap-3">
          <span className="text-stat font-semibold tabular">
            {correct} / {quiz.questions.length}
          </span>
          <span className="text-sm text-fg-3">{t('practice.correctRate', { pct: Math.round((correct / quiz.questions.length) * 100) })}</span>
        </div>
        <div className="divide-y divide-line border-y border-line">
          {quiz.questions.map((x, k) => {
            const ok = answers[k] === x.answer
            return (
              <div key={x.id} className="flex items-start gap-3 py-3">
                <Icon icon={ok ? Check : X} size={15} className={cx('mt-[3px]', ok ? 'text-ok' : 'text-bad')} />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm">{x.stem}</p>
                  <p className="mt-0.5 text-meta text-fg-3">
                    {x.topic}
                    {!ok && answers[k] !== null && ` · ${t('practice.yourAnswer')} ${letter(answers[k]!)} · ${t('practice.correctAnswer')} ${letter(x.answer)}`}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
        {correct < quiz.questions.length && (
          <p className="mt-4 flex items-center gap-2 text-sm text-fg-2">
            {analyzing ? <Spinner /> : <Icon icon={Sparkles} size={14} className="text-fg-3" />}
            {analyzing ? t('practice.analyzing') : t('practice.addedToMistakes')}
          </p>
        )}
        <div className="mt-8 flex gap-2">
          <Button
            icon={RotateCcw}
            onClick={() => {
              setAnswers(quiz.questions.map(() => null))
              setI(0)
              setRevealed(false)
              setFinished(false)
            }}
          >
            {t('practice.retry')}
          </Button>
          <Button variant="ghost" onClick={() => go({ page: 'practice', view: 'mistakes' })}>
            {t('practice.viewMistakes')}
          </Button>
        </div>
      </Page>
    )
  }

  return (
    <Page
      width="read"
      title={quiz.title}
      meta={[course?.displayName, t('practice.progress', { i: i + 1, n: quiz.questions.length })].filter(Boolean).join(' · ')}
      actions={
        <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={() => go({ page: 'practice' })}>
          {t('practice.exit')}
        </Button>
      }
    >
      <div className="mb-6 flex gap-1">
        {quiz.questions.map((x, k) => (
          <span
            key={x.id}
            className={cx(
              'h-1 flex-1 rounded-full',
              k < i ? (answers[k] === quiz.questions[k].answer ? 'bg-ok/60' : 'bg-bad/60') : k === i ? 'bg-fg-2' : 'bg-active'
            )}
          />
        ))}
      </div>
      <p className="selectable text-body text-fg">{q.stem}</p>
      <div className="mt-5 space-y-2">
        {q.choices.map((c, k) => {
          const isAnswer = revealed && k === q.answer
          const isWrongPick = revealed && k === picked && k !== q.answer
          return (
            <button
              key={k}
              disabled={revealed}
              onClick={() => setAnswers(answers.map((a, j) => (j === i ? k : a)))}
              className={cx(
                'flex w-full items-start gap-3 rounded-md border px-3.5 py-2.5 text-left text-sm transition-colors',
                isAnswer
                  ? 'border-ok bg-ok/8'
                  : isWrongPick
                    ? 'border-bad bg-bad/8'
                    : picked === k
                      ? 'border-fg-2 bg-hover'
                      : 'border-line hover:border-line-strong hover:bg-hover'
              )}
            >
              <span className={cx('w-4 shrink-0 font-medium', isAnswer ? 'text-ok' : isWrongPick ? 'text-bad' : 'text-fg-3')}>{letter(k)}</span>
              <span className="selectable flex-1">{c}</span>
              {isAnswer && <Icon icon={Check} size={15} className="mt-[3px] text-ok" />}
              {isWrongPick && <Icon icon={X} size={15} className="mt-[3px] text-bad" />}
            </button>
          )
        })}
      </div>
      {revealed && (
        <div className="anim-pop mt-5 rounded-md bg-sunken px-4 py-3">
          <div className="mb-1 text-meta font-medium text-fg-3">{t('practice.explanation')}</div>
          <p className="selectable text-sm leading-relaxed text-fg-2">{q.explanation}</p>
        </div>
      )}
      <div className="mt-6 flex items-center justify-end gap-4">
        <span className="text-meta text-fg-3">{t('practice.keysHint')}</span>
        {!revealed ? (
          <Button variant="primary" disabled={picked === null} onClick={() => setRevealed(true)}>
            {t('practice.submit')}
          </Button>
        ) : i < quiz.questions.length - 1 ? (
          <Button
            variant="primary"
            onClick={() => {
              setI(i + 1)
              setRevealed(false)
            }}
          >
            {t('practice.next')}
          </Button>
        ) : (
          <Button variant="primary" onClick={finish}>
            {t('practice.finish')}
          </Button>
        )}
      </div>
    </Page>
  )
}

function MistakeItem({ m, courseName, color }: { m: Mistake; courseName?: string; color?: number }): ReactNode {
  const { t } = useTranslation()
  const { notify } = useUI()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  return (
    <div className="border-b border-line">
      <button onClick={() => setOpen(!open)} className="-mx-2 flex w-[calc(100%+16px)] items-start gap-3 rounded-md px-2 py-3 text-left hover:bg-hover">
        <div className="min-w-0 flex-1">
          <p className={cx('text-sm', !open && 'truncate', m.resolved && 'text-fg-3')}>{m.question.stem}</p>
          <div className="mt-1.5 flex items-center gap-1.5 text-meta text-fg-3">
            {color !== undefined && <CourseDot color={color} className="h-1.5 w-1.5" />}
            {courseName && <span className="max-w-[200px] truncate">{courseName}</span>}
            <Tag>{m.topic}</Tag>
            <span className="ml-1">{relativeTime(m.createdAt)}</span>
          </div>
        </div>
        <span className="flex shrink-0 items-center gap-1.5 pt-px">
          {m.cause && <Tag tone={CAUSE_TONE[m.cause]}>{t(`cause.${m.cause}`)}</Tag>}
          {m.resolved && <Tag tone="ok">{t('practice.mastered')}</Tag>}
        </span>
      </button>
      {open && (
        <div className="anim-pop space-y-3 pb-4">
          <div className="space-y-1">
            {m.question.choices.map((c, k) => (
              <div key={k} className={cx('flex gap-2 text-sm', k === m.question.answer ? 'text-ok' : k === m.chosen ? 'text-bad' : 'text-fg-2')}>
                <span className="w-4 font-medium">{letter(k)}</span>
                <span className="selectable flex-1">{c}</span>
                {k === m.question.answer && <span className="text-meta">{t('practice.correctAnswer')}</span>}
                {k === m.chosen && <span className="text-meta">{t('practice.yourAnswer')}</span>}
              </div>
            ))}
          </div>
          <div className="rounded-md bg-sunken px-4 py-3 text-sm leading-relaxed">
            {m.analysis ? (
              <>
                <div className="mb-1 text-meta font-medium text-fg-3">{t('practice.aiAnalysis')}</div>
                <p className="selectable text-fg-2">{m.analysis}</p>
              </>
            ) : (
              <p className="selectable text-fg-2">{m.question.explanation}</p>
            )}
          </div>
          <div className="flex gap-2">
            {!m.analysis && (
              <Button
                size="sm"
                icon={Sparkles}
                loading={busy}
                onClick={async () => {
                  setBusy(true)
                  try {
                    await analyze(m, courseName ?? null)
                  } catch (e) {
                    notify(errorText(e), 'error')
                  } finally {
                    setBusy(false)
                  }
                }}
              >
                {t('practice.analyze')}
              </Button>
            )}
            <Button size="sm" variant="ghost" icon={Check} onClick={() => db.mistakes.update(m.id, { resolved: !m.resolved })}>
              {m.resolved ? t('practice.unmark') : t('practice.markMastered')}
            </Button>
            <Button size="sm" variant="danger" icon={Trash2} onClick={() => db.mistakes.delete(m.id)}>
              {t('common.delete')}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

export function PracticePage({ id, view }: { id?: string; view?: string }): ReactNode {
  const { t } = useTranslation()
  const { go } = useUI()
  const courseMap = useCourseMap()
  const quizzes = useLiveQuery(() => db.quizzes.orderBy('createdAt').reverse().toArray(), [])
  const attempts = useLiveQuery(() => db.attempts.toArray(), [])
  const mistakes = useLiveQuery(() => db.mistakes.orderBy('createdAt').reverse().toArray(), [])
  const [tab, setTab] = useState<string>(view ?? 'quizzes')
  const [showResolved, setShowResolved] = useState(false)
  const [focus, setFocus] = useState<{ topic: string; courseId: string | null; source: string } | null>(null)
  useEffect(() => {
    if (view) setTab(view)
  }, [view])

  const weak = useMemo(() => {
    const map = new Map<string, { topic: string; courseId: string | null; count: number; last: number }>()
    for (const m of mistakes ?? []) {
      if (m.resolved) continue
      const base = m.courseId ? courseMap.get(m.courseId)?.baseName ?? '' : ''
      const key = `${base}|${m.topic.toLowerCase()}`
      const cur = map.get(key) ?? { topic: m.topic, courseId: m.courseId, count: 0, last: 0 }
      cur.count++
      cur.last = Math.max(cur.last, m.createdAt)
      map.set(key, cur)
    }
    return [...map.values()].sort((a, b) => b.count - a.count || b.last - a.last)
  }, [mistakes, courseMap])

  const quiz = id ? quizzes?.find((q) => q.id === id) : undefined
  if (id && quiz) return <QuizPlayer key={quiz.id} quiz={quiz} />

  const best = (qid: string): string | null => {
    const list = (attempts ?? []).filter((a) => a.quizId === qid)
    if (!list.length) return null
    const b = list.reduce((x, y) => (y.correct / y.total > x.correct / x.total ? y : x))
    return `${b.correct}/${b.total}`
  }
  const visibleMistakes = (mistakes ?? []).filter((m) => showResolved || !m.resolved)
  const maxWeak = Math.max(1, ...weak.map((w) => w.count))

  const practiceTopic = async (w: { topic: string; courseId: string | null }): Promise<void> => {
    const base = w.courseId ? courseMap.get(w.courseId)?.baseName : undefined
    const notes = (await db.notes.toArray()).filter((n) => n.courseId && courseMap.get(n.courseId)?.baseName === base)
    const related = (mistakes ?? []).filter((m) => m.topic === w.topic).map((m) => `- ${m.question.stem}`).join('\n')
    const source = `Weak topic: ${w.topic}\nQuestions the student got wrong:\n${related}\n\nStudent notes:\n${notes.map((n) => n.markdown).join('\n\n').slice(0, 8000)}`
    setFocus({ topic: w.topic, courseId: w.courseId, source })
  }

  return (
    <Page
      title={t('nav.practice')}
      meta={t('practice.meta', { quizzes: quizzes?.length ?? 0, mistakes: (mistakes ?? []).filter((m) => !m.resolved).length })}
      tabs={
        <Tabs
          value={tab}
          onChange={(v) => {
            setTab(v)
            go({ page: 'practice', view: v })
          }}
          items={[
            { value: 'quizzes', label: t('practice.quizzes'), count: quizzes?.length },
            { value: 'mistakes', label: t('practice.mistakes'), count: (mistakes ?? []).filter((m) => !m.resolved).length },
            { value: 'weak', label: t('practice.weak'), count: weak.length }
          ]}
        />
      }
    >
      {tab === 'quizzes' &&
        (quizzes?.length ? (
          <div className="divide-y divide-line border-y border-line">
            {quizzes.map((q) => {
              const c = q.courseId ? courseMap.get(q.courseId) : undefined
              const b = best(q.id)
              return (
                <div key={q.id} onClick={() => go({ page: 'practice', id: q.id })} className="group -mx-2 flex items-center gap-4 rounded-md px-2 py-3 hover:bg-hover">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{q.title}</div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-meta text-fg-3">
                      {c && <CourseDot color={c.color} className="h-1.5 w-1.5" />}
                      {c && <span>{c.displayName} ·</span>}
                      <span>{t('practice.nQuestions', { count: q.questions.length })}</span>
                      <span>· {relativeTime(q.createdAt)}</span>
                    </div>
                  </div>
                  <span className="w-20 text-right text-sm tabular text-fg-2">{b ? t('practice.best', { score: b }) : t('practice.notTaken')}</span>
                  <div onClick={(e) => e.stopPropagation()}>
                    <Menu
                      align="end"
                      trigger={
                        <button className="rounded-md p-1 text-fg-3 opacity-0 group-hover:opacity-100 hover:bg-active hover:text-fg" aria-label={t('common.more')}>
                          <Icon icon={MoreHorizontal} />
                        </button>
                      }
                      items={[{ label: t('common.delete'), icon: Trash2, danger: true, onSelect: () => db.quizzes.delete(q.id) }]}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <Empty title={t('practice.noQuizzes')} action={<Button onClick={() => go({ page: 'notes' })}>{t('practice.goNotes')}</Button>} />
        ))}

      {tab === 'mistakes' && (
        <>
          <div className="mb-2 flex items-center justify-end gap-2 text-meta text-fg-3">
            {t('practice.showMastered')}
            <Switch checked={showResolved} onChange={setShowResolved} />
          </div>
          {visibleMistakes.length ? (
            <div>
              {visibleMistakes.map((m) => {
                const c = m.courseId ? courseMap.get(m.courseId) : undefined
                return <MistakeItem key={m.id} m={m} courseName={c?.displayName} color={c?.color} />
              })}
            </div>
          ) : (
            <Empty title={t('practice.noMistakes')} />
          )}
        </>
      )}

      {tab === 'weak' &&
        (weak.length ? (
          <div className="divide-y divide-line border-y border-line">
            {weak.map((w) => {
              const c = w.courseId ? courseMap.get(w.courseId) : undefined
              return (
                <div key={`${w.courseId}|${w.topic}`} className="grid grid-cols-[minmax(0,1fr)_240px_auto] items-center gap-6 py-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{w.topic}</div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-meta text-fg-3">
                      {c && <CourseDot color={c.color} className="h-1.5 w-1.5" />}
                      {c?.displayName ?? t('notes.uncategorized')}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-active">
                      <div className="h-full rounded-full bg-bad/60" style={{ width: `${(w.count / maxWeak) * 100}%` }} />
                    </div>
                    <span className="flex w-16 items-baseline justify-end gap-1">
                      <span className="text-h2 font-semibold text-bad tabular">{w.count}</span>
                      <span className="text-meta text-fg-3">{t('practice.timesWrong')}</span>
                    </span>
                  </div>
                  <Button size="sm" icon={Sparkles} onClick={() => practiceTopic(w)}>
                    {t('practice.drill')}
                  </Button>
                </div>
              )
            })}
          </div>
        ) : (
          <Empty title={t('practice.noWeak')} />
        ))}

      <QuizGenDialog
        open={!!focus}
        onClose={() => setFocus(null)}
        source={focus?.source ?? ''}
        course={focus?.courseId ? courseMap.get(focus.courseId) : undefined}
        focus={focus?.topic}
        defaultTitle={focus ? t('practice.drillTitle', { topic: focus.topic }) : ''}
      />
    </Page>
  )
}
