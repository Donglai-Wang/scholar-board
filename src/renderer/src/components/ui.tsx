import { clsx } from 'clsx'
import type { LucideIcon } from 'lucide-react'
import { Check, ChevronDown, X } from 'lucide-react'
import { Dialog as RDialog, DropdownMenu, Switch as RSwitch, Tooltip as RTooltip } from 'radix-ui'
import {
  forwardRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes
} from 'react'

export const cx = clsx

// ---------- Icon ----------

export function Icon({ icon: C, size = 16, className }: { icon: LucideIcon; size?: number; className?: string }): ReactNode {
  return <C size={size} strokeWidth={1.5} className={cx('shrink-0', className)} aria-hidden />
}

// ---------- Button ----------

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: 'sm' | 'md'
  icon?: LucideIcon
  loading?: boolean
}

const variants: Record<Variant, string> = {
  primary: 'bg-accent text-accent-fg hover:bg-accent-hover disabled:opacity-50',
  secondary: 'border border-line-strong bg-raised text-fg hover:bg-hover disabled:opacity-50',
  ghost: 'text-fg-2 hover:bg-hover hover:text-fg disabled:opacity-40',
  danger: 'text-bad hover:bg-bad/10 disabled:opacity-40'
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon, loading, className, children, disabled, ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cx(
        'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-medium transition-colors duration-150',
        size === 'sm' ? 'h-7 px-2 text-sm' : 'h-8 px-3 text-sm',
        variants[variant],
        className
      )}
      {...rest}
    >
      {loading ? <Spinner /> : icon ? <Icon icon={icon} size={size === 'sm' ? 14 : 15} /> : null}
      {children}
    </button>
  )
})

export const IconButton = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string; shortcut?: string; active?: boolean; size?: 'sm' | 'md' }
>(function IconButton({ icon, label, shortcut, active, size = 'md', className, ...rest }, ref) {
  return (
    <Tooltip label={label} shortcut={shortcut}>
      <button
        ref={ref}
        aria-label={label}
        className={cx(
          'inline-flex items-center justify-center rounded-md text-fg-2 transition-colors duration-150 hover:bg-hover hover:text-fg disabled:opacity-40',
          size === 'sm' ? 'h-6 w-6' : 'h-7 w-7',
          active && 'bg-active text-fg',
          className
        )}
        {...rest}
      >
        <Icon icon={icon} size={size === 'sm' ? 14 : 16} />
      </button>
    </Tooltip>
  )
})

export function Spinner({ className }: { className?: string }): ReactNode {
  return (
    <svg className={cx('h-3.5 w-3.5 animate-spin', className)} viewBox="0 0 16 16" fill="none" aria-hidden>
      <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.5" />
      <path d="M14.5 8A6.5 6.5 0 0 0 8 1.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

// ---------- Inputs ----------

const field =
  'rounded-sm border border-line-strong bg-raised px-2.5 text-sm text-fg placeholder:text-fg-3 outline-none transition-colors focus:border-accent focus-visible:outline-none disabled:opacity-60'

/** Full width unless the caller sets its own width (avoids w-full fighting w-16). */
const widthOf = (className?: string): string => (className && /(^|\s)w-/.test(className) ? '' : 'w-full')

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...rest },
  ref
) {
  return <input ref={ref} className={cx(field, 'h-8', widthOf(className), className)} {...rest} />
})

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...rest }, ref) {
    return <textarea ref={ref} className={cx(field, 'resize-none py-2 leading-relaxed', widthOf(className), className)} {...rest} />
  }
)

export function Select({
  className,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode }): ReactNode {
  return (
    <div className={cx('relative', className)}>
      <select className={cx(field, 'h-8 w-full appearance-none pr-7')} {...rest}>
        {children}
      </select>
      <Icon icon={ChevronDown} size={14} className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-fg-3" />
    </div>
  )
}

export function Switch({
  checked,
  onChange,
  label
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label?: string
}): ReactNode {
  return (
    <RSwitch.Root
      checked={checked}
      onCheckedChange={onChange}
      aria-label={label}
      className="relative h-[18px] w-8 shrink-0 rounded-full bg-line-strong transition-colors data-[state=checked]:bg-accent"
    >
      <RSwitch.Thumb className="block h-3.5 w-3.5 translate-x-0.5 rounded-full bg-white transition-transform duration-150 data-[state=checked]:translate-x-[16px] dark:bg-raised dark:data-[state=checked]:bg-white" />
    </RSwitch.Root>
  )
}

/** Round task checkbox. */
export function TaskCheck({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }): ReactNode {
  return (
    <button
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation()
        onChange()
      }}
      className={cx(
        'group/check flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors',
        checked ? 'border-fg-3 bg-fg-3 text-bg' : 'border-line-strong hover:border-fg-2'
      )}
    >
      <Check size={10} strokeWidth={2.5} className={cx(checked ? 'opacity-100' : 'opacity-0 group-hover/check:opacity-40 group-hover/check:text-fg-2')} />
    </button>
  )
}

// ---------- Tooltip ----------

export function TooltipProvider({ children }: { children: ReactNode }): ReactNode {
  return <RTooltip.Provider delayDuration={500} skipDelayDuration={200}>{children}</RTooltip.Provider>
}

export function Tooltip({ label, shortcut, children, side = 'bottom' }: { label: ReactNode; shortcut?: string; children: ReactNode; side?: 'top' | 'bottom' | 'left' | 'right' }): ReactNode {
  return (
    <RTooltip.Root>
      <RTooltip.Trigger asChild>{children}</RTooltip.Trigger>
      <RTooltip.Portal>
        <RTooltip.Content
          side={side}
          sideOffset={6}
          className="anim-pop z-50 flex items-center gap-2 rounded-sm bg-fg px-2 py-1 text-meta text-bg"
        >
          {label}
          {shortcut && <span className="opacity-60">{shortcut}</span>}
        </RTooltip.Content>
      </RTooltip.Portal>
    </RTooltip.Root>
  )
}

export function Kbd({ children }: { children: ReactNode }): ReactNode {
  return (
    <kbd className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-sm border border-line px-1 font-sans text-[11px] text-fg-3">
      {children}
    </kbd>
  )
}

// ---------- Dialog ----------

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width = 520
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  children: ReactNode
  footer?: ReactNode
  width?: number
}): ReactNode {
  return (
    <RDialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <RDialog.Portal>
        <RDialog.Overlay className="fixed inset-0 z-40 bg-black/20 dark:bg-black/50" />
        <RDialog.Content
          style={{ width }}
          className="anim-pop fixed top-[12vh] left-1/2 z-50 flex max-h-[76vh] max-w-[calc(100vw-48px)] -translate-x-1/2 flex-col rounded-lg border border-line bg-raised shadow-pop outline-none"
        >
          <div className="flex items-start justify-between gap-4 px-5 pt-4 pb-3">
            <div>
              <RDialog.Title className="text-base font-semibold">{title}</RDialog.Title>
              {description ? (
                <RDialog.Description className="mt-0.5 text-sm text-fg-2">{description}</RDialog.Description>
              ) : (
                <RDialog.Description className="sr-only">{typeof title === 'string' ? title : ''}</RDialog.Description>
              )}
            </div>
            <RDialog.Close asChild>
              <button aria-label="Close" className="-mr-1 rounded-md p-1 text-fg-3 hover:bg-hover hover:text-fg">
                <Icon icon={X} />
              </button>
            </RDialog.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">{children}</div>
          {footer && <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
        </RDialog.Content>
      </RDialog.Portal>
    </RDialog.Root>
  )
}

// ---------- Menu ----------

export interface MenuItem {
  label: string
  icon?: LucideIcon
  onSelect: () => void
  danger?: boolean
  checked?: boolean
  shortcut?: string
}

export function Menu({
  trigger,
  items,
  align = 'start'
}: {
  trigger: ReactNode
  items: (MenuItem | 'separator')[]
  align?: 'start' | 'end'
}): ReactNode {
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align={align}
          sideOffset={4}
          className="anim-pop z-50 min-w-[200px] rounded-md border border-line bg-raised p-1 shadow-pop"
        >
          {items.map((it, i) =>
            it === 'separator' ? (
              <DropdownMenu.Separator key={i} className="my-1 h-px bg-line" />
            ) : (
              <DropdownMenu.Item
                key={i}
                onSelect={it.onSelect}
                className={cx(
                  'flex h-7 items-center gap-2 rounded-sm px-2 text-sm outline-none data-[highlighted]:bg-hover',
                  it.danger ? 'text-bad' : 'text-fg'
                )}
              >
                {it.icon && <Icon icon={it.icon} size={15} className={it.danger ? '' : 'text-fg-2'} />}
                <span className="flex-1">{it.label}</span>
                {it.checked && <Icon icon={Check} size={14} className="text-fg-2" />}
                {it.shortcut && <span className="text-meta text-fg-3">{it.shortcut}</span>}
              </DropdownMenu.Item>
            )
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

// ---------- Layout bits ----------

/** Section heading: optional icon, title, quiet count, and an action on the right. */
export function SectionLabel({
  children,
  action,
  className,
  icon,
  count
}: {
  children: ReactNode
  action?: ReactNode
  className?: string
  icon?: LucideIcon
  count?: number
}): ReactNode {
  return (
    <div className={cx('flex h-8 items-center justify-between gap-3', className)}>
      <h3 className="flex min-w-0 items-center gap-2 text-sm font-medium text-fg">
        {icon && <Icon icon={icon} size={15} className="text-fg-3" />}
        <span className="truncate">{children}</span>
        {count !== undefined && <span className="text-sm font-normal text-fg-3 tabular">{count}</span>}
      </h3>
      {action}
    </div>
  )
}

export function Tabs<T extends string>({
  value,
  onChange,
  items,
  className
}: {
  value: T
  onChange: (v: T) => void
  items: { value: T; label: ReactNode; count?: number }[]
  className?: string
}): ReactNode {
  return (
    <div role="tablist" className={cx('flex gap-5 border-b border-line', className)}>
      {items.map((it) => (
        <button
          key={it.value}
          role="tab"
          aria-selected={value === it.value}
          onClick={() => onChange(it.value)}
          className={cx(
            '-mb-px flex h-9 items-center gap-1.5 border-b-2 text-sm transition-colors',
            value === it.value ? 'border-fg font-medium text-fg' : 'border-transparent text-fg-2 hover:text-fg'
          )}
        >
          {it.label}
          {it.count !== undefined && <span className="text-meta text-fg-3 tabular">{it.count}</span>}
        </button>
      ))}
    </div>
  )
}

export function Segmented<T extends string>({
  value,
  onChange,
  items
}: {
  value: T
  onChange: (v: T) => void
  items: { value: T; label: ReactNode }[]
}): ReactNode {
  return (
    <div className="inline-flex rounded-md border border-line bg-sunken p-0.5">
      {items.map((it) => (
        <button
          key={it.value}
          onClick={() => onChange(it.value)}
          className={cx(
            'h-6 rounded-sm px-2.5 text-sm transition-colors',
            value === it.value ? 'bg-raised text-fg shadow-[0_0_0_1px_var(--border)]' : 'text-fg-2 hover:text-fg'
          )}
        >
          {it.label}
        </button>
      ))}
    </div>
  )
}

export function Empty({ title, action, className }: { title: ReactNode; action?: ReactNode; className?: string }): ReactNode {
  return (
    <div className={cx('flex flex-col items-center justify-center gap-3 py-14 text-center', className)}>
      <p className="text-sm text-fg-3">{title}</p>
      {action}
    </div>
  )
}

export function CourseDot({ color, className }: { color: number; className?: string }): ReactNode {
  return <span className={cx('inline-block h-2 w-2 shrink-0 rounded-full', className)} style={{ background: `var(--course-${color % 8})` }} />
}

export const courseTint = (color: number, pct = 12): string =>
  `color-mix(in srgb, var(--course-${color % 8}) ${pct}%, transparent)`

export function Bar({ value, className }: { value: number | null; className?: string }): ReactNode {
  return (
    <div className={cx('h-1 overflow-hidden rounded-full bg-active', className)}>
      {value !== null && <div className="h-full rounded-full bg-fg-2" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />}
    </div>
  )
}

export function AiBadge({ children }: { children: ReactNode }): ReactNode {
  return <span className="text-meta text-fg-3">{children}</span>
}
