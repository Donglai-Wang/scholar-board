import { useLiveQuery } from 'dexie-react-hooks'
import { Camera, FileText, Plus, Search } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, CourseDot, cx, Icon, IconButton } from '../../components/ui'
import { relativeTime } from '../../lib/dates'
import { db, uid, type Note } from '../../lib/db'
import { useCourseMap, useCurrentCourses } from '../../lib/hooks'
import { useUI } from '../../lib/store'
import { NoteEditor } from './NoteEditor'

export function NotesPage({ id }: { id?: string }): ReactNode {
  const { t } = useTranslation()
  const { go, openPhotoImport } = useUI()
  const notes = useLiveQuery(() => db.notes.orderBy('updatedAt').reverse().toArray(), [])
  const courses = useCurrentCourses() ?? []
  const courseMap = useCourseMap()
  const [q, setQ] = useState('')
  const note = id ? notes?.find((n) => n.id === id) : undefined

  const groups = useMemo(() => {
    const list = (notes ?? []).filter(
      (n) => !q || n.title.toLowerCase().includes(q.toLowerCase()) || n.markdown.toLowerCase().includes(q.toLowerCase())
    )
    // Group by course identity (baseName) so a note follows its course across quarters.
    const out: { key: string; label: string; color: number | null; items: Note[] }[] = []
    const baseOf = (n: Note): string => (n.courseId ? courseMap.get(n.courseId)?.baseName ?? '' : '')
    for (const c of courses) {
      const items = list.filter((n) => baseOf(n) === c.baseName)
      if (items.length) out.push({ key: c.baseName, label: c.displayName, color: c.color, items })
    }
    const known = new Set(courses.map((c) => c.baseName))
    const rest = list.filter((n) => !known.has(baseOf(n)))
    if (rest.length) out.push({ key: '_', label: t('notes.uncategorized'), color: null, items: rest })
    return out
  }, [notes, courses, courseMap, q, t])

  const create = async (): Promise<void> => {
    const nid = uid()
    const courseId = note?.courseId ?? null
    await db.notes.add({ id: nid, courseId, title: '', blocks: null, markdown: '', origin: 'manual', createdAt: Date.now(), updatedAt: Date.now() })
    go({ page: 'notes', id: nid })
  }

  return (
    <div className="flex h-full">
      <aside className="flex w-64 shrink-0 flex-col border-r border-line">
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
          <h2 className="text-base font-semibold">{t('nav.notes')}</h2>
          <div className="flex items-center gap-0.5">
            <IconButton icon={Camera} label={t('actions.photoImport')} onClick={() => openPhotoImport()} />
            <IconButton icon={Plus} label={t('notes.new')} onClick={create} />
          </div>
        </div>
        <div className="px-3 pb-2">
          <div className="relative">
            <Icon icon={Search} size={14} className="absolute top-1/2 left-2.5 -translate-y-1/2 text-fg-3" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t('notes.search')}
              className="h-8 w-full rounded-md bg-hover pr-2 pl-8 text-sm outline-none placeholder:text-fg-3 focus:bg-active"
            />
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
          {groups.map((g) => (
            <div key={g.key} className="mt-2">
              <div className="flex h-7 items-center gap-2 px-2 text-meta font-medium text-fg-3">
                {g.color !== null && <CourseDot color={g.color} className="h-1.5 w-1.5" />}
                <span className="truncate">{g.label}</span>
              </div>
              {g.items.map((n) => (
                <button
                  key={n.id}
                  onClick={() => go({ page: 'notes', id: n.id })}
                  className={cx(
                    'flex w-full flex-col rounded-md px-2 py-1.5 text-left',
                    n.id === id ? 'bg-active' : 'hover:bg-hover'
                  )}
                >
                  <span className={cx('truncate text-sm', n.id === id ? 'font-medium text-fg' : 'text-fg')}>{n.title || t('notes.untitled')}</span>
                  <span className="text-meta text-fg-3">{relativeTime(n.updatedAt)}</span>
                </button>
              ))}
            </div>
          ))}
          {notes && !notes.length && <p className="px-2 py-4 text-sm text-fg-3">{t('notes.none')}</p>}
        </div>
      </aside>
      <div className="min-w-0 flex-1 overflow-y-auto">
        {note ? (
          <NoteEditor key={note.id} note={note} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
            <Icon icon={FileText} size={28} className="text-fg-3" />
            <p className="text-sm text-fg-3">{t('notes.pick')}</p>
            <div className="flex gap-2">
              <Button icon={Plus} onClick={create}>
                {t('notes.new')}
              </Button>
              <Button variant="primary" icon={Camera} onClick={() => openPhotoImport()}>
                {t('actions.photoImport')}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
