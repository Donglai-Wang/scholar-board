import { format } from 'date-fns'
import { ImagePlus, RotateCcw, RotateCw } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Markdown } from '../../components/Markdown'
import { Button, cx, Dialog, Icon, IconButton, Segmented, Select, Spinner } from '../../components/ui'
import { kbd } from '../../lib/platform'
import { errorText, visionStream } from '../../lib/ai'
import { db, setKV, uid } from '../../lib/db'
import { useCurrentCourses } from '../../lib/hooks'
import { cropNormalized, loadBitmap, renderRotated, saveAsset, toBlob } from '../../lib/image'
import { FIG_PATTERN, PHOTO_PROMPT } from '../../lib/prompts'
import { useUI } from '../../lib/store'

type Step = 'pick' | 'preview' | 'running'

/** Turns the model's transcription into note Markdown: crops each [[FIG]] box into an image. */
async function buildMarkdown(raw: string, canvas: HTMLCanvasElement, photoUrl: string, photoLabel: string, figLabel: string): Promise<string> {
  const parts: string[] = []
  let last = 0
  for (const m of raw.matchAll(FIG_PATTERN)) {
    parts.push(raw.slice(last, m.index))
    const box = m.slice(1, 5).map(Number) as [number, number, number, number]
    const crop = cropNormalized(canvas, box)
    if (crop) parts.push(`\n![${figLabel}](${await saveAsset(await toBlob(crop))})\n`)
    last = (m.index ?? 0) + m[0].length
  }
  parts.push(raw.slice(last))
  const body = parts
    .join('')
    .replace(/^>\s*图[:：]\s*/gm, `> ${figLabel}：`)
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return `${body}\n\n---\n\n![${photoLabel}](${photoUrl})\n`
}

function guessTitle(md: string, fallback: string): string {
  const first = md
    .split('\n')
    .map((l) => l.replace(/^#+\s*|\*\*/g, '').trim())
    .find((l) => l && !l.startsWith('[[') && !l.startsWith('>') && !l.startsWith('!') && !l.startsWith('|'))
  return first ? first.slice(0, 48) : fallback
}

export function PhotoImportDialog(): ReactNode {
  const { t } = useTranslation()
  const { photoImport, closePhotoImport, go, notify } = useUI()
  const courses = useCurrentCourses() ?? []
  const [step, setStep] = useState<Step>('pick')
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null)
  const [turns, setTurns] = useState(0)
  const [preview, setPreview] = useState<string>('')
  const [mode, setMode] = useState<'fast' | 'fine'>('fast')
  const [courseId, setCourseId] = useState('')
  const [text, setText] = useState('')
  const [phase, setPhase] = useState('')
  const ctrl = useRef<AbortController | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const appendTo = photoImport.noteId

  useEffect(() => {
    if (photoImport.open) {
      setStep('pick')
      setBitmap(null)
      setTurns(0)
      setText('')
      setPhase('')
      if (appendTo) db.notes.get(appendTo).then((n) => setCourseId(n?.courseId ?? ''))
    }
  }, [photoImport.open, appendTo])

  useEffect(() => {
    if (!bitmap) return
    setPreview(renderRotated(bitmap, turns, 900).toDataURL('image/jpeg', 0.8))
  }, [bitmap, turns])

  const take = async (file: File | null | undefined): Promise<void> => {
    if (!file || !(file.type.startsWith('image/') || /\.(heic|heif)$/i.test(file.name))) return
    try {
      const bmp = await loadBitmap(file)
      setBitmap(bmp)
      // Landscape photos of notebook pages are usually sideways.
      setTurns(bmp.width > bmp.height * 1.15 ? 3 : 0)
      setStep('preview')
    } catch (e) {
      notify(errorText(e), 'error')
    }
  }

  useEffect(() => {
    if (!photoImport.open || step !== 'pick') return
    const onPaste = (e: ClipboardEvent): void => {
      const f = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith('image/'))?.getAsFile()
      if (f) take(f)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photoImport.open, step])

  const run = async (): Promise<void> => {
    if (!bitmap) return
    setStep('running')
    setText('')
    setPhase(t('photo.reading'))
    const c = new AbortController()
    ctrl.current = c
    try {
      const canvas = renderRotated(bitmap, turns, 1600)
      const photoUrl = await saveAsset(await toBlob(canvas))
      const raw = await visionStream(canvas.toDataURL('image/jpeg', 0.85), PHOTO_PROMPT, mode === 'fine', setText, c.signal)
      setPhase(t('photo.cropping'))
      const md = await buildMarkdown(raw, canvas, photoUrl, t('photo.original'), t('photo.figure'))
      if (appendTo) {
        await setKV(`append:${appendTo}`, `\n---\n\n${md}`)
        closePhotoImport()
        go({ page: 'notes', id: appendTo })
      } else {
        const id = uid()
        await db.notes.add({
          id,
          courseId: courseId || null,
          title: guessTitle(raw, t('photo.defaultTitle', { date: format(new Date(), 'M/d HH:mm') })),
          blocks: null,
          markdown: md,
          origin: 'photo',
          createdAt: Date.now(),
          updatedAt: Date.now()
        })
        closePhotoImport()
        go({ page: 'notes', id })
      }
      notify(t('photo.done'))
    } catch (e) {
      if (!c.signal.aborted) notify(errorText(e), 'error')
      setStep('preview')
    }
  }

  const cancel = (): void => {
    ctrl.current?.abort()
    closePhotoImport()
  }

  const display = text.replace(FIG_PATTERN, '').replace(/^>\s*图[:：]/gm, `> ${t('photo.figure')}：`)

  return (
    <Dialog
      open={photoImport.open}
      onClose={cancel}
      title={appendTo ? t('notes.addPhoto') : t('actions.photoImport')}
      description={step === 'running' ? phase : step === 'preview' ? t('photo.previewHint') : t('photo.hint')}
      width={step === 'pick' ? 560 : 860}
      footer={
        step === 'pick' ? undefined : step === 'preview' ? (
          <>
            <Button variant="ghost" onClick={() => setStep('pick')}>
              {t('photo.another')}
            </Button>
            <Button variant="primary" onClick={run}>
              {t('photo.start')}
            </Button>
          </>
        ) : (
          <Button variant="ghost" onClick={cancel}>
            {t('common.cancel')}
          </Button>
        )
      }
    >
      {step === 'pick' && (
        <button
          onClick={() => fileInput.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            take(e.dataTransfer.files[0])
          }}
          className="flex h-56 w-full flex-col items-center justify-center gap-3 rounded-md border border-dashed border-line-strong text-fg-3 hover:border-fg-3 hover:bg-hover"
        >
          <Icon icon={ImagePlus} size={24} />
          <span className="text-sm text-fg-2">{t('photo.drop')}</span>
          <span className="text-meta">{t('photo.dropHint', { paste: kbd('Ctrl+V') })}</span>
          <input ref={fileInput} type="file" accept="image/*,.heic,.heif" className="hidden" onChange={(e) => take(e.target.files?.[0])} />
        </button>
      )}

      {step === 'preview' && (
        <div className="grid grid-cols-[minmax(0,1fr)_260px] gap-6">
          <div className="flex h-[440px] items-center justify-center rounded-md border border-line bg-sunken p-2">
            {preview && <img src={preview} alt="" className="max-h-full max-w-full object-contain" />}
          </div>
          <div className="space-y-5">
            <div>
              <div className="mb-1.5 text-meta text-fg-3">{t('photo.rotate')}</div>
              <div className="flex gap-1">
                <IconButton icon={RotateCcw} label={t('photo.rotateLeft')} onClick={() => setTurns(turns + 3)} className="border border-line" />
                <IconButton icon={RotateCw} label={t('photo.rotateRight')} onClick={() => setTurns(turns + 1)} className="border border-line" />
              </div>
              <p className="mt-1.5 text-meta text-fg-3">{t('photo.rotateHint')}</p>
            </div>
            <div>
              <div className="mb-1.5 text-meta text-fg-3">{t('photo.mode')}</div>
              <Segmented
                value={mode}
                onChange={setMode}
                items={[
                  { value: 'fast', label: t('photo.fast') },
                  { value: 'fine', label: t('photo.fine') }
                ]}
              />
              <p className="mt-1.5 text-meta text-fg-3">{mode === 'fast' ? t('photo.fastHint') : t('photo.fineHint')}</p>
            </div>
            {!appendTo && (
              <div>
                <div className="mb-1.5 text-meta text-fg-3">{t('tasks.course')}</div>
                <Select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
                  <option value="">{t('notes.noCourse')}</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.displayName}
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </div>
        </div>
      )}

      {step === 'running' && (
        <div className="grid grid-cols-[200px_minmax(0,1fr)] gap-6">
          <div className="rounded-md border border-line bg-sunken p-1.5">{preview && <img src={preview} alt="" className="w-full" />}</div>
          <div className={cx('h-[440px] overflow-y-auto rounded-md border border-line bg-bg px-5 py-4')}>
            {display ? (
              <Markdown text={display} />
            ) : (
              <div className="flex items-center gap-2 text-sm text-fg-3">
                <Spinner /> {mode === 'fine' ? t('photo.fineWaiting') : t('photo.waiting')}
              </div>
            )}
          </div>
        </div>
      )}
    </Dialog>
  )
}
