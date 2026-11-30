import { X } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cx, Icon } from './ui'

/** Document-style page: big title, one quiet meta line, optional tabs, then content. */
export function Page({
  title,
  meta,
  actions,
  tabs,
  width = 'data',
  children,
  serif
}: {
  title: ReactNode
  meta?: ReactNode
  actions?: ReactNode
  tabs?: ReactNode
  width?: 'data' | 'read'
  children: ReactNode
  serif?: boolean
}): ReactNode {
  return (
    <div className={cx('mx-auto px-12 pt-10 pb-24', width === 'data' ? 'max-w-[1200px]' : 'max-w-[816px]')}>
      <header className="mb-6">
        <div className="flex items-end justify-between gap-6">
          <div className="min-w-0">
            <h1 className={cx('text-h1 text-fg', serif ? 'font-serif font-medium' : 'font-semibold tracking-tight')}>{title}</h1>
            {meta && <div className="mt-1.5 text-sm text-fg-3">{meta}</div>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2 pb-1">{actions}</div>}
        </div>
        {tabs && <div className="mt-5">{tabs}</div>}
      </header>
      {children}
    </div>
  )
}

/** Linear-style detail panel sliding in from the right edge of the main area. */
export function SidePanel({
  open,
  onClose,
  title,
  meta,
  actions,
  children,
  width = 440
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  meta?: ReactNode
  actions?: ReactNode
  children: ReactNode
  width?: number
}): ReactNode {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !document.querySelector('[role="dialog"]')) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  const root = document.getElementById('panel-root')
  const panel = (
    <aside
      style={{ width }}
      className="anim-panel absolute top-0 right-0 bottom-0 z-20 flex flex-col border-l border-line bg-raised shadow-pop"
    >
      <div className="flex items-start justify-between gap-3 border-b border-line px-5 pt-4 pb-3">
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold">{title}</h2>
          {meta && <div className="mt-0.5 text-sm text-fg-3">{meta}</div>}
        </div>
        <div className="flex items-center gap-1">
          {actions}
          <button onClick={onClose} aria-label="Close" className="rounded-md p-1 text-fg-3 hover:bg-hover hover:text-fg">
            <Icon icon={X} />
          </button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
    </aside>
  )
  return root ? createPortal(panel, root) : panel
}

/** Label/value row used in panels and settings. */
export function Field({ label, children, hint }: { label: ReactNode; children: ReactNode; hint?: ReactNode }): ReactNode {
  return (
    <div className="flex min-h-9 items-center justify-between gap-4 py-1">
      <div className="min-w-0">
        <div className="text-sm text-fg">{label}</div>
        {hint && <div className="text-meta text-fg-3">{hint}</div>}
      </div>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </div>
  )
}
