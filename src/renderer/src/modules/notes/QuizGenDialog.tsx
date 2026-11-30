import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Dialog, Segmented, Select } from '../../components/ui'
import { chatJson, errorText } from '../../lib/ai'
import { db, uid, type Course } from '../../lib/db'
import { quizMessages, quizSchema, type Difficulty } from '../../lib/prompts'
import { useUI } from '../../lib/store'

/** Generates a multiple-choice quiz from some source text and opens it in Practice. */
export function QuizGenDialog({
  open,
  onClose,
  source,
  course,
  noteId,
  focus,
  defaultTitle
}: {
  open: boolean
  onClose: () => void
  source: string
  course: Course | undefined
  noteId?: string | null
  focus?: string
  defaultTitle: string
}): ReactNode {
  const { t } = useTranslation()
  const { go, notify } = useUI()
  const [count, setCount] = useState('5')
  const [difficulty, setDifficulty] = useState<Difficulty>('medium')
  const [busy, setBusy] = useState(false)

  const run = async (): Promise<void> => {
    setBusy(true)
    try {
      const r = await chatJson(
        quizMessages({ source, courseName: course?.baseName ?? null, count: Number(count), difficulty, focus }),
        quizSchema,
        0.6
      )
      const id = uid()
      await db.quizzes.add({
        id,
        noteId: noteId ?? null,
        courseId: course?.id ?? null,
        title: r.title || defaultTitle,
        questions: r.questions.map((q) => ({ ...q, id: uid() })),
        createdAt: Date.now()
      })
      onClose()
      go({ page: 'practice', id })
    } catch (e) {
      notify(errorText(e), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('quizGen.title')}
      description={focus ? t('quizGen.focusHint', { focus }) : t('quizGen.hint')}
      width={440}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" onClick={run} loading={busy}>
            {busy ? t('quizGen.generating') : t('quizGen.generate')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-sm text-fg-2">{t('quizGen.count')}</span>
          <Select value={count} onChange={(e) => setCount(e.target.value)} className="w-24">
            {['3', '5', '8', '10'].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm text-fg-2">{t('quizGen.difficulty')}</span>
          <Segmented
            value={difficulty}
            onChange={setDifficulty}
            items={(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => ({ value: d, label: t(`quizGen.${d}`) }))}
          />
        </div>
      </div>
    </Dialog>
  )
}
