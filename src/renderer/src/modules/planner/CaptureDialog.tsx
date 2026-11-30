import { AlertCircle, ImageIcon } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { TASK_TYPES } from '../../components/tasks'
import { Button, cx, Dialog, Icon, Input, Select, Spinner, Textarea } from '../../components/ui'
import { kbd } from '../../lib/platform'
import { chatJson, errorText, ocr } from '../../lib/ai'
import { fromLocalInput, toLocalInput } from '../../lib/dates'
import { db, uid, type TaskType } from '../../lib/db'
import { useCurrentCourses } from '../../lib/hooks'
import { blobToDataUrl } from '../../lib/image'
import { captureMessages, captureSchema } from '../../lib/prompts'
import { useUI } from '../../lib/store'

interface Row {
  key: string
  include: boolean
  title: string
  courseId: string
  due: string
  type: TaskType
  confidence: number
}

export function CaptureDialog(): ReactNode {
  const { t } = useTranslation()
  const { capture, closeCapture, notify } = useUI()
  const courses = useCurrentCourses() ?? []
  const [text, setText] = useState('')
  const [rows, setRows] = useState<Row[] | null>(null)
  const [busy, setBusy] = useState<'parse' | 'ocr' | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (capture.open) {
      setText(capture.text ?? '')
      setRows(null)
      setError(null)
      setBusy(null)
    }
  }, [capture])

  const parse = async (input = text): Promise<void> => {
    if (!input.trim()) return
    setBusy('parse')
    setError(null)
    try {
      const { tasks } = await chatJson(captureMessages(input, courses), captureSchema)
      if (!tasks.length) {
        setError(t('capture.nothingFound'))
        return
      }
      setRows(
        tasks.map((x) => ({
          key: uid(),
          include: true,
          title: x.title,
          courseId: courses.some((c) => c.id === x.courseId) ? (x.courseId as string) : '',
          due: x.due ? toLocalInput(new Date(x.due).toISOString()) : '',
          type: x.type,
          confidence: x.confidence
        }))
      )
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(null)
    }
  }

  const onPaste = async (e: React.ClipboardEvent): Promise<void> => {
    const file = [...e.clipboardData.items].find((i) => i.type.startsWith('image/'))?.getAsFile()
    if (!file) return
    e.preventDefault()
    setBusy('ocr')
    setError(null)
    try {
      const md = await ocr(await blobToDataUrl(file))
      const clean = md.replace(/!\[[^\]]*\]\([^)]*\)/g, '').trim()
      const merged = [text.trim(), clean].filter(Boolean).join('\n\n')
      setText(merged)
      setBusy(null)
      await parse(merged)
    } catch (err) {
      setError(errorText(err))
      setBusy(null)
    }
  }

  const add = async (): Promise<void> => {
    const chosen = (rows ?? []).filter((r) => r.include && r.title.trim())
    await db.tasks.bulkAdd(
      chosen.map((r) => ({
        id: uid(),
        title: r.title.trim(),
        courseId: r.courseId || null,
        dueAt: fromLocalInput(r.due),
        type: r.type,
        done: false,
        source: 'capture' as const,
        note: text.trim(),
        createdAt: Date.now()
      }))
    )
    notify(t('capture.added', { count: chosen.length }))
    closeCapture()
  }

  const update = (key: string, patch: Partial<Row>): void => setRows((rs) => rs!.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  const count = (rows ?? []).filter((r) => r.include).length

  return (
    <Dialog
      open={capture.open}
      onClose={closeCapture}
      title={t('actions.capture')}
      description={rows ? t('capture.reviewHint') : t('capture.hint')}
      width={rows ? 760 : 600}
      footer={
        rows ? (
          <>
            <Button variant="ghost" onClick={() => setRows(null)}>
              {t('common.back')}
            </Button>
            <Button variant="primary" onClick={add} disabled={!count}>
              {t('capture.addN', { count })}
            </Button>
          </>
        ) : (
          <>
            <Button variant="ghost" onClick={closeCapture}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" onClick={() => parse()} loading={busy === 'parse'} disabled={!text.trim() || !!busy}>
              {t('capture.parse')}
            </Button>
          </>
        )
      }
    >
      {!rows ? (
        <div className="space-y-2">
          <Textarea
            autoFocus
            rows={8}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onPaste={onPaste}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) parse()
            }}
            placeholder={t('capture.placeholder')}
          />
          <div className="flex items-center justify-between text-meta text-fg-3">
            <span className="flex items-center gap-1.5">
              {busy === 'ocr' ? <Spinner /> : <Icon icon={ImageIcon} size={13} />}
              {busy === 'ocr' ? t('capture.ocrBusy') : t('capture.pasteImage', { paste: kbd('Ctrl+V') })}
            </span>
            <span>{kbd('Ctrl+Enter')}</span>
          </div>
          {error && (
            <p className="flex items-center gap-1.5 text-sm text-bad">
              <Icon icon={AlertCircle} size={14} />
              {error}
            </p>
          )}
        </div>
      ) : (
        <div className="divide-y divide-line border-y border-line">
          {rows.map((r) => {
            const unsure = r.confidence < 0.7 || !r.courseId || !r.due
            return (
              <div key={r.key} className={cx('grid grid-cols-[20px_minmax(0,1fr)_170px_190px_100px] items-center gap-2 py-2', !r.include && 'opacity-50')}>
                <input type="checkbox" checked={r.include} onChange={(e) => update(r.key, { include: e.target.checked })} className="h-3.5 w-3.5 accent-[var(--accent)]" />
                <div className="min-w-0">
                  <Input value={r.title} onChange={(e) => update(r.key, { title: e.target.value })} />
                  {unsure && <div className="mt-0.5 text-[11px] text-warn">{t('capture.checkThis')}</div>}
                </div>
                <Select value={r.courseId} onChange={(e) => update(r.key, { courseId: e.target.value })}>
                  <option value="">{t('tasks.noCourse')}</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.displayName}
                    </option>
                  ))}
                </Select>
                <Input type="datetime-local" value={r.due} onChange={(e) => update(r.key, { due: e.target.value })} />
                <Select value={r.type} onChange={(e) => update(r.key, { type: e.target.value as TaskType })}>
                  {TASK_TYPES.map((k) => (
                    <option key={k} value={k}>
                      {t(`taskType.${k}`)}
                    </option>
                  ))}
                </Select>
              </div>
            )
          })}
        </div>
      )}
    </Dialog>
  )
}
