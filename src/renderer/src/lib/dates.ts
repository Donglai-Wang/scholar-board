import { differenceInCalendarDays, format, isSameDay } from 'date-fns'
import i18n from '../i18n'

const lang = (): string => (i18n.language === 'en' ? 'en-US' : 'zh-CN')

export function weekdayShort(d: Date): string {
  return new Intl.DateTimeFormat(lang(), { weekday: 'short' }).format(d)
}

export function weekdayLong(d: Date): string {
  return new Intl.DateTimeFormat(lang(), { weekday: 'long' }).format(d)
}

export function monthDay(d: Date): string {
  return new Intl.DateTimeFormat(lang(), { month: 'short', day: 'numeric' }).format(d)
}

export function fullDate(d: Date): string {
  return new Intl.DateTimeFormat(lang(), { month: 'long', day: 'numeric', weekday: 'long' }).format(d)
}

export function time(d: Date): string {
  return format(d, 'HH:mm')
}

/** "今天 23:59" · "明天 22:00" · "周三 23:59" · "12月10日" */
export function dueLabel(iso: string | null, now = new Date()): string {
  if (!iso) return i18n.t('due.none')
  const d = new Date(iso)
  const days = differenceInCalendarDays(d, now)
  const t = time(d)
  const showTime = t !== '23:59' && t !== '00:00'
  const withTime = (s: string): string => (showTime ? `${s} ${t}` : s)
  if (days < 0) return i18n.t('due.overdue', { count: -days })
  if (days === 0) return withTime(i18n.t('due.today'))
  if (days === 1) return withTime(i18n.t('due.tomorrow'))
  if (days < 7) return withTime(weekdayShort(d))
  return monthDay(d)
}

export function relativeTime(ts: number, now = Date.now()): string {
  const m = Math.round((now - ts) / 60000)
  if (m < 1) return i18n.t('time.justNow')
  if (m < 60) return i18n.t('time.minutesAgo', { count: m })
  const h = Math.round(m / 60)
  if (h < 24) return i18n.t('time.hoursAgo', { count: h })
  const d = new Date(ts)
  if (isSameDay(d, new Date(now - 86400000))) return i18n.t('time.yesterday')
  return monthDay(d)
}

export type DayPart = 'night' | 'morning' | 'noon' | 'afternoon' | 'evening'

export function dayPart(d = new Date()): DayPart {
  const h = d.getHours()
  if (h < 5) return 'night'
  if (h < 11) return 'morning'
  if (h < 13) return 'noon'
  if (h < 18) return 'afternoon'
  return 'evening'
}

/** Monday = 0 … Sunday = 6 */
export const weekdayIndex = (d: Date): number => (d.getDay() + 6) % 7

export function toLocalInput(iso: string | null): string {
  if (!iso) return ''
  return format(new Date(iso), "yyyy-MM-dd'T'HH:mm")
}

export function fromLocalInput(v: string): string | null {
  if (!v) return null
  const d = new Date(v)
  return isNaN(d.getTime()) ? null : d.toISOString()
}

/** 'yyyy-MM-dd' → "12月20日" this year, "2027年3月15日" otherwise (localized). */
export function dayLabel(ymd: string, now = new Date()): string {
  const d = new Date(`${ymd}T00:00:00`)
  const opts: Intl.DateTimeFormatOptions =
    d.getFullYear() === now.getFullYear() ? { month: 'short', day: 'numeric' } : { year: 'numeric', month: 'short', day: 'numeric' }
  return new Intl.DateTimeFormat(lang(), opts).format(d)
}
