import { differenceInCalendarDays } from 'date-fns'
import type { LucideIcon } from 'lucide-react'
import { ChevronRight, Info, RefreshCw, Sparkles } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { monthDay, time, weekdayShort } from '../lib/dates'
import { cx, Icon, IconButton, Tooltip } from './ui'

// Visual anchors used across pages: tags, stat tiles, due labels, AI insight blocks, bars.

export type Tone = 'neutral' | 'bad' | 'warn' | 'ok' | 'info' | 'accent'

const TONE_VAR: Record<Exclude<Tone, 'neutral'>, string> = { bad: '--bad', warn: '--warn', ok: '--ok', info: '--info', accent: '--accent' }

export const toneText = (tone: Tone): string | undefined => (tone === 'neutral' ? undefined : `var(${TONE_VAR[tone]})`)

/** Small tinted label. */
export function Tag({
  tone = 'neutral',
  icon,
  children,
  title,
  className
}: {
  tone?: Tone
  icon?: LucideIcon
  children: ReactNode
  title?: string
  className?: string
}): ReactNode {
  const style =
    tone === 'neutral'
      ? undefined
      : { color: `var(${TONE_VAR[tone]})`, background: `color-mix(in srgb, var(${TONE_VAR[tone]}) 11%, transparent)` }
  return (
    <span
      title={title}
      style={style}
      className={cx(
        'inline-flex h-5 shrink-0 items-center gap-1 rounded-sm px-1.5 text-meta font-medium whitespace-nowrap',
        tone === 'neutral' && 'bg-hover text-fg-2',
        className
      )}
    >
      {icon && <Icon icon={icon} size={12} />}
      {children}
    </span>
  )
}

/** Large number with a quiet label; lives inside a StatRow. */
export function StatTile({
  label,
  value,
  sub,
  tone = 'neutral',
  onClick,
  children,
  compact
}: {
  label: ReactNode
  value: ReactNode
  sub?: ReactNode
  tone?: Tone
  onClick?: () => void
  children?: ReactNode
  /** smaller number, for side panels */
  compact?: boolean
}): ReactNode {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag onClick={onClick} className={cx('min-w-0 flex-1 text-left first:pl-0 last:pr-0', compact ? 'px-3' : 'px-5', onClick && 'group')}>
      <div className="text-meta text-fg-3">{label}</div>
      <div className="mt-1 flex items-baseline gap-2">
        <span className={cx(compact ? 'text-h2 font-semibold tracking-tight tabular' : 'text-[26px] leading-8 font-semibold tracking-tight tabular', onClick && 'group-hover:underline group-hover:decoration-line-strong group-hover:underline-offset-4')} style={{ color: toneText(tone) }}>
          {value}
        </span>
        {sub && <span className="min-w-0 truncate text-sm text-fg-2">{sub}</span>}
      </div>
      {children}
    </Tag>
  )
}

export function StatRow({ children, className }: { children: ReactNode; className?: string }): ReactNode {
  return <div className={cx('flex items-stretch divide-x divide-line', className)}>{children}</div>
}

/** Due-date label: red when overdue, amber for today/tomorrow, grey within a week, plain text later. */
export function DueTag({ iso, done, now = new Date() }: { iso: string | null; done?: boolean; now?: Date }): ReactNode {
  const { t } = useTranslation()
  if (!iso || done) return null
  const d = new Date(iso)
  const days = differenceInCalendarDays(d, now)
  const hm = time(d)
  const at = hm !== '23:59' && hm !== '00:00' ? ` ${hm}` : ''
  if (d < now) return <Tag tone="bad">{days === 0 ? t('due.todayPast', { time: hm }) : t('due.overdue', { count: Math.max(1, -days) })}</Tag>
  if (days === 0) return <Tag tone="warn">{t('due.today') + at}</Tag>
  if (days === 1) return <Tag tone="warn">{t('due.tomorrow') + at}</Tag>
  if (days < 7) return <Tag>{weekdayShort(d) + at}</Tag>
  return <span className="text-meta whitespace-nowrap text-fg-3 tabular">{monthDay(d)}</span>
}

/** Days-left label for far deadlines (applications). */
export function CountdownTag({ date, now = new Date() }: { date: string; now?: Date }): ReactNode {
  const { t } = useTranslation()
  const days = differenceInCalendarDays(new Date(`${date}T00:00:00`), now)
  if (days < 0) return <Tag>{t('kit.passed')}</Tag>
  return <Tag tone={days <= 14 ? 'bad' : days <= 45 ? 'warn' : 'neutral'}>{t('kit.daysLeft', { count: days })}</Tag>
}

/** AI-generated block: thin accent rule, a headline, then compact items. */
export function Insight({
  label,
  headline,
  children,
  onRefresh,
  busy,
  className
}: {
  label: ReactNode
  headline?: ReactNode
  children?: ReactNode
  onRefresh?: () => void
  busy?: boolean
  className?: string
}): ReactNode {
  const { t } = useTranslation()
  return (
    <section className={cx('border-l-2 border-accent/70 pl-4', className)}>
      <div className="flex h-6 items-center justify-between">
        <span className="flex items-center gap-1.5 text-meta text-fg-3">
          <Icon icon={Sparkles} size={12} className="text-accent" />
          {label}
        </span>
        {onRefresh && <IconButton icon={RefreshCw} size="sm" label={t('kit.regenerate')} onClick={onRefresh} disabled={busy} className={busy ? 'animate-spin' : ''} />}
      </div>
      {headline && <p className={cx('selectable mt-0.5 text-base font-medium text-fg', busy && 'opacity-60')}>{headline}</p>}
      {children && <div className={cx('mt-2', busy && 'opacity-60')}>{children}</div>}
    </section>
  )
}

export function InsightItem({
  icon,
  tone = 'neutral',
  children,
  trailing,
  onClick
}: {
  icon: LucideIcon
  tone?: Tone
  children: ReactNode
  trailing?: ReactNode
  onClick?: () => void
}): ReactNode {
  return (
    <div onClick={onClick} className={cx('-mx-2 flex min-h-8 items-center gap-2.5 rounded-md px-2 py-1 text-sm', onClick && 'hover:bg-hover')}>
      <span style={{ color: toneText(tone) }} className={cx('shrink-0', tone === 'neutral' && 'text-fg-3')}>
        <Icon icon={icon} size={15} />
      </span>
      <div className="selectable min-w-0 flex-1">{children}</div>
      {trailing}
    </div>
  )
}

/** ⓘ with the explanation in a tooltip, instead of a paragraph on the page. */
export function InfoTip({ text, className }: { text: ReactNode; className?: string }): ReactNode {
  return (
    <Tooltip label={<span className="block max-w-[340px] leading-relaxed whitespace-normal">{text}</span>}>
      <span tabIndex={0} className={cx('inline-flex cursor-help text-fg-3 hover:text-fg-2', className)}>
        <Icon icon={Info} size={14} />
      </span>
    </Tooltip>
  )
}

export function Disclosure({ summary, children, defaultOpen = false, className }: { summary: ReactNode; children: ReactNode; defaultOpen?: boolean; className?: string }): ReactNode {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className={className}>
      <button onClick={() => setOpen(!open)} className="flex items-center gap-1 text-sm text-fg-2 hover:text-fg">
        <Icon icon={ChevronRight} size={14} className={cx('transition-transform duration-150', open && 'rotate-90')} />
        {summary}
      </button>
      {open && <div className="anim-pop mt-2">{children}</div>}
    </div>
  )
}

/** Horizontal track: middle-50% band and the student's score marker. */
export function RangeBar({ lo, hi, value, min, max }: { lo: number; hi: number; value: number | null; min: number; max: number }): ReactNode {
  const pos = (v: number): number => Math.max(0, Math.min(100, ((v - min) / (max - min)) * 100))
  return (
    <div className="relative mt-2 h-2">
      <div className="absolute inset-x-0 top-[3px] h-0.5 rounded-full bg-active" />
      <div className="absolute top-0 h-2 rounded-sm bg-fg-3/45" style={{ left: `${pos(lo)}%`, width: `${Math.max(2, pos(hi) - pos(lo))}%` }} />
      {value !== null && (
        <div className="absolute -top-[3px] h-3.5 w-[3px] -translate-x-1/2 rounded-full bg-accent" style={{ left: `${pos(value)}%` }} />
      )}
    </div>
  )
}

/** 1–3 rating as filled dots. */
export function Dots({ value, max = 3, label }: { value: number; max?: number; label?: string }): ReactNode {
  return (
    <span className="inline-flex items-center gap-[3px]" title={label} aria-label={label}>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={cx('h-1.5 w-1.5 rounded-full', i < value ? 'bg-fg-2' : 'bg-active')} />
      ))}
    </span>
  )
}

export function Progress({ value, max, tone = 'neutral', className }: { value: number; max: number; tone?: Tone; className?: string }): ReactNode {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100))
  return (
    <div className={cx('h-1 overflow-hidden rounded-full bg-active', className)}>
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: toneText(tone) ?? 'var(--text-3)' }} />
    </div>
  )
}
