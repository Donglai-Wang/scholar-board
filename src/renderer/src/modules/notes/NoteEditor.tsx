import type { Block } from '@blocknote/core'
import * as locales from '@blocknote/core/locales'
import { BlockNoteView, lightDefaultTheme, darkDefaultTheme, type Theme } from '@blocknote/mantine'
import { useCreateBlockNote } from '@blocknote/react'
import '@blocknote/mantine/style.css'
import { useLiveQuery } from 'dexie-react-hooks'
import { Camera, Check, Network, Sparkles, Target, Trash2, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Markdown } from '../../components/Markdown'
import { Button, cx, Dialog, Icon, Menu, Select, Spinner, Tabs } from '../../components/ui'
import { chat, errorText, stream } from '../../lib/ai'
import { relativeTime } from '../../lib/dates'
import { db, getKV, setKV, type Note } from '../../lib/db'
import { useCourseMap, useCurrentCourses } from '../../lib/hooks'
import { saveAsset } from '../../lib/image'
import { mindmapMessages, organizeMessages } from '../../lib/prompts'
import { useUI } from '../../lib/store'
import { Mindmap } from './Mindmap'
import { QuizGenDialog } from './QuizGenDialog'
import { Copy, MoreHorizontal } from 'lucide-react'

function bnTheme(dark: boolean): Theme {
  const v = (name: string): string => getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  const base = dark ? darkDefaultTheme : lightDefaultTheme
  return {
    colors: {
      editor: { text: v('--text'), background: v('--bg') },
      menu: { text: v('--text'), background: v('--bg-raised') },
      tooltip: { text: v('--bg'), background: v('--text') },
      hovered: { text: v('--text'), background: v('--bg-hover') },
      selected: { text: v('--text'), background: v('--bg-active') },
      disabled: { text: v('--text-3'), background: v('--bg-sidebar') },
      shadow: dark ? 'transparent' : 'rgba(0,0,0,0.08)',
      border: v('--border'),
      sideMenu: v('--text-3'),
      highlights: base.colors?.highlights
    },
    borderRadius: 6,
    fontFamily: v('--font-sans') || 'Inter, "HarmonyOS Sans SC", sans-serif'
  }
}

/** Parsed Markdown images default to full width; keep photos and figures at a readable size. */
function sizeImages(blocks: Block[]): Block[] {
  return blocks.map((b) => {
    const children = b.children?.length ? sizeImages(b.children) : b.children
    if (b.type === 'image') {
      const p = b.props as Record<string, unknown>
      if (!p.previewWidth) {
        const label = `${p.caption ?? ''} ${p.name ?? ''}`
        const previewWidth = /原始照片|Original photo/.test(label) ? 520 : 400
        return { ...b, children, props: { ...p, previewWidth } } as unknown as Block
      }
    }
    return { ...b, children }
  })
}

const parse = (editor: { tryParseMarkdownToBlocks: (md: string) => Block[] }, md: string): Block[] =>
  sizeImages(editor.tryParseMarkdownToBlocks(md))

function useIsDark(): boolean {
  const [dark, setDark] = useState(document.documentElement.dataset.theme === 'dark')
  useEffect(() => {
    const obs = new MutationObserver(() => setDark(document.documentElement.dataset.theme === 'dark'))
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => obs.disconnect()
  }, [])
  return dark
}

/** Streams an AI rewrite of the note and lets the user replace or append it. */
function OrganizeDialog({
  open,
  onClose,
  source,
  courseName,
  onApply
}: {
  open: boolean
  onClose: () => void
  source: string
  courseName: string | null
  onApply: (md: string, mode: 'replace' | 'append') => void
}): ReactNode {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const [state, setState] = useState<'idle' | 'running' | 'done' | 'error'>('idle')
  const [error, setError] = useState('')
  const ctrl = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!open) return
    setText('')
    setState('running')
    const c = new AbortController()
    ctrl.current = c
    stream({ messages: organizeMessages(source, courseName), temperature: 0.2, maxTokens: 8000 }, setText, c.signal)
      .then((final) => {
        setText(final)
        setState('done')
      })
      .catch((e) => {
        if (c.signal.aborted) return
        setError(errorText(e))
        setState('error')
      })
    return () => c.abort()
  }, [open, source, courseName])

  return (
    <Dialog
      open={open}
      onClose={() => {
        ctrl.current?.abort()
        onClose()
      }}
      title={t('notes.organize')}
      description={state === 'running' ? t('notes.organizing') : t('notes.organizeHint')}
      width={780}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button disabled={state !== 'done'} onClick={() => onApply(text, 'append')}>
            {t('notes.appendToNote')}
          </Button>
          <Button variant="primary" disabled={state !== 'done'} onClick={() => onApply(text, 'replace')}>
            {t('notes.replaceNote')}
          </Button>
        </>
      }
    >
      {state === 'error' ? (
        <p className="py-6 text-sm text-bad">{error}</p>
      ) : (
        <div className="min-h-[240px] rounded-md border border-line bg-bg px-5 py-4">
          {text ? <Markdown text={text} /> : <p className="anim-pulse text-sm text-fg-3">{t('ai.thinking')}</p>}
        </div>
      )}
    </Dialog>
  )
}

export function NoteEditor({ note }: { note: Note }): ReactNode {
  const { t, i18n } = useTranslation()
  const dark = useIsDark()
  const { notify, openPhotoImport, go } = useUI()
  const courses = useCurrentCourses() ?? []
  const courseMap = useCourseMap()
  const course = note.courseId ? courseMap.get(note.courseId) : undefined
  const [title, setTitle] = useState(note.title)
  const [view, setView] = useState<'note' | 'mindmap'>('note')
  const [organizing, setOrganizing] = useState<string | null>(null)
  const [quizSource, setQuizSource] = useState<string | null>(null)
  const [mapBusy, setMapBusy] = useState(false)
  const [saved, setSaved] = useState(true)
  const saveTimer = useRef<number | undefined>(undefined)
  const pendingAppend = useLiveQuery(() => db.kv.get(`append:${note.id}`), [note.id])

  const editor = useCreateBlockNote(
    {
      initialContent: (note.blocks as Block[] | null)?.length ? (note.blocks as Block[]) : undefined,
      dictionary: i18n.language === 'en' ? locales.en : locales.zh,
      uploadFile: async (file: File) => saveAsset(file, file.name.split('.').pop() || 'png'),
      tables: { splitCells: false, cellBackgroundColor: false, cellTextColor: false, headers: true }
    },
    [note.id]
  )

  const persist = useCallback(async (touch = true) => {
    const blocks = editor.document
    const markdown = editor.blocksToMarkdownLossy(blocks)
    await db.notes.update(note.id, touch ? { blocks, markdown, updatedAt: Date.now() } : { blocks })
    setSaved(true)
  }, [editor, note.id])

  // Notes created from Markdown (demo, photo import) get their blocks on first open.
  useEffect(() => {
    if (note.blocks === null && note.markdown) {
      const blocks = parse(editor, note.markdown)
      editor.replaceBlocks(editor.document, blocks)
      persist(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor])

  // Photo pages imported into this note.
  useEffect(() => {
    const md = pendingAppend?.value as string | undefined
    if (!md) return
    const blocks = parse(editor, md)
    const last = editor.document[editor.document.length - 1]
    if (last) editor.insertBlocks(blocks, last, 'after')
    else editor.replaceBlocks(editor.document, blocks)
    db.kv.delete(`append:${note.id}`)
    persist()
  }, [pendingAppend, editor, note.id, persist])

  useEffect(() => () => window.clearTimeout(saveTimer.current), [])

  const onChange = (): void => {
    setSaved(false)
    window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => persist(), 600)
  }

  const currentMarkdown = (): string => editor.blocksToMarkdownLossy(editor.document)

  const apply = async (md: string, mode: 'replace' | 'append'): Promise<void> => {
    const blocks = parse(editor, md)
    if (mode === 'replace') {
      await setKV(`backup:${note.id}`, currentMarkdown())
      editor.replaceBlocks(editor.document, blocks)
      notify(t('notes.replaced'))
    } else {
      editor.insertBlocks(blocks, editor.document[editor.document.length - 1], 'after')
    }
    setOrganizing(null)
    await persist()
  }

  const generateMap = async (): Promise<void> => {
    const md = currentMarkdown()
    if (!md.trim()) return notify(t('notes.emptyNote'), 'error')
    setView('mindmap')
    setMapBusy(true)
    try {
      const r = await chat({ messages: mindmapMessages(md, title), temperature: 0.2 })
      const outline = r.content.replace(/^```(?:markdown)?\s*|\s*```$/g, '').trim()
      await db.notes.update(note.id, { mindmap: outline })
    } catch (e) {
      notify(errorText(e), 'error')
    } finally {
      setMapBusy(false)
    }
  }

  const ai = (fn: () => void) => () => {
    if (!currentMarkdown().trim()) return notify(t('notes.emptyNote'), 'error')
    fn()
  }

  return (
    <div className="mx-auto max-w-[816px] px-12 pt-10 pb-32">
      <textarea
        value={title}
        rows={1}
        placeholder={t('notes.untitled')}
        onChange={(e) => {
          setTitle(e.target.value)
          db.notes.update(note.id, { title: e.target.value, updatedAt: Date.now() })
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault()
            editor.focus()
          }
        }}
        className="selectable w-full resize-none overflow-hidden bg-transparent text-h1 font-semibold tracking-tight text-fg outline-none placeholder:text-fg-3"
        style={{ fieldSizing: 'content' } as React.CSSProperties}
      />

      <div className="mt-3 flex items-center gap-3 text-sm text-fg-3">
        <Select value={note.courseId ?? ''} onChange={(e) => db.notes.update(note.id, { courseId: e.target.value || null })} className="w-56">
          <option value="">{t('notes.noCourse')}</option>
          {course && !courses.some((c) => c.id === course.id) && <option value={course.id}>{course.displayName}</option>}
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.displayName}
            </option>
          ))}
        </Select>
        <span>{saved ? t('notes.savedAt', { time: relativeTime(note.updatedAt) }) : t('notes.saving')}</span>
        {note.origin === 'photo' && <span>· {t('notes.fromPhoto')}</span>}
        <div className="flex-1" />
        <Menu
          align="end"
          trigger={
            <button className="rounded-md p-1 text-fg-3 hover:bg-hover hover:text-fg" aria-label={t('common.more')}>
              <Icon icon={MoreHorizontal} />
            </button>
          }
          items={[
            {
              label: t('notes.copyMarkdown'),
              icon: Copy,
              onSelect: async () => {
                await navigator.clipboard.writeText(`# ${title || t('notes.untitled')}

${currentMarkdown()}`)
                notify(t('notes.copied'))
              }
            },
            {
              label: t('notes.restoreBackup'),
              icon: X,
              onSelect: async () => {
                const md = await getKV<string | null>(`backup:${note.id}`, null)
                if (!md) return notify(t('notes.noBackup'))
                editor.replaceBlocks(editor.document, parse(editor, md))
                persist()
              }
            },
            'separator',
            {
              label: t('notes.delete'),
              icon: Trash2,
              danger: true,
              onSelect: async () => {
                await db.notes.delete(note.id)
                go({ page: 'notes' })
              }
            }
          ]}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-1 border-y border-line py-1.5">
        <Button variant="ghost" size="sm" icon={Sparkles} onClick={ai(() => setOrganizing(currentMarkdown()))}>
          {t('notes.organize')}
        </Button>
        <Button variant="ghost" size="sm" icon={Network} onClick={ai(generateMap)} loading={mapBusy}>
          {note.mindmap ? t('notes.regenerateMap') : t('notes.mindmap')}
        </Button>
        <Button variant="ghost" size="sm" icon={Target} onClick={ai(() => setQuizSource(currentMarkdown()))}>
          {t('notes.makeQuiz')}
        </Button>
        <Button variant="ghost" size="sm" icon={Camera} onClick={() => openPhotoImport(note.id)}>
          {t('notes.addPhoto')}
        </Button>
      </div>

      {(note.mindmap || mapBusy) && (
        <Tabs
          className="mt-4"
          value={view}
          onChange={setView}
          items={[
            { value: 'note', label: t('notes.tabNote') },
            { value: 'mindmap', label: t('notes.tabMindmap') }
          ]}
        />
      )}

      <div className={cx('mt-6 -mx-[54px]', view !== 'note' && 'hidden')}>
        <BlockNoteView editor={editor} theme={bnTheme(dark)} onChange={onChange} />
      </div>

      {view === 'mindmap' && (
        <div className="sb-mindmap mt-4 h-[560px] rounded-md border border-line bg-raised">
          {mapBusy && !note.mindmap ? (
            <div className="flex h-full items-center justify-center gap-2 text-sm text-fg-3">
              <Spinner /> {t('notes.mapBusy')}
            </div>
          ) : note.mindmap ? (
            <Mindmap markdown={note.mindmap} />
          ) : null}
        </div>
      )}
      {view === 'mindmap' && note.mindmap && (
        <p className="mt-2 flex items-center gap-1.5 text-meta text-fg-3">
          <Icon icon={Check} size={12} /> {t('notes.mapHint')}
        </p>
      )}

      <OrganizeDialog
        open={organizing !== null}
        onClose={() => setOrganizing(null)}
        source={organizing ?? ''}
        courseName={course?.baseName ?? null}
        onApply={apply}
      />
      <QuizGenDialog
        open={quizSource !== null}
        onClose={() => setQuizSource(null)}
        source={quizSource ?? ''}
        course={course}
        noteId={note.id}
        defaultTitle={title || t('notes.untitled')}
      />
    </div>
  )
}
