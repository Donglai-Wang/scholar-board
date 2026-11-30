import type { Slot } from './db'

// SNA 2026–27 bell schedule (Mon–Fri). Friday ends after P8.
export interface Period {
  period: number
  start: string
  end: string
  kind: 'class' | 'lunch' | 'rest'
}

export const BELL: Period[] = [
  { period: 1, start: '08:00', end: '08:45', kind: 'class' },
  { period: 2, start: '08:55', end: '09:40', kind: 'class' },
  { period: 3, start: '09:50', end: '10:35', kind: 'class' },
  { period: 4, start: '10:45', end: '11:30', kind: 'class' },
  { period: 5, start: '11:30', end: '12:25', kind: 'lunch' },
  { period: 6, start: '12:25', end: '13:20', kind: 'rest' },
  { period: 7, start: '13:20', end: '14:05', kind: 'class' },
  { period: 8, start: '14:15', end: '15:00', kind: 'class' },
  { period: 9, start: '15:20', end: '16:05', kind: 'class' },
  { period: 10, start: '16:15', end: '17:00', kind: 'class' }
]

export const EVENING = [
  { start: '18:30', end: '19:15' },
  { start: '19:25', end: '20:10' },
  { start: '20:20', end: '21:00' }
]

export const LAST_PERIOD_BY_DAY = [10, 10, 10, 10, 8]

export const periodInfo = (p: number): Period | undefined => BELL.find((b) => b.period === p)

export const toMinutes = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

const DAY: Record<string, number> = { M: 0, T: 1, Tu: 1, W: 2, Th: 3, F: 4 }

/**
 * Parse the period/day suffix SNA puts in course names:
 * "P4(M-W,F)", "P1(M) 7(F)", "P7(M-Th) 8(Tu-F)", "P1(D)" (D = every day).
 */
export function parseSlots(name: string): Slot[] {
  const start = name.search(/\bP\d{1,2}\(/)
  if (start < 0) return []
  const slots: Slot[] = []
  for (const m of name.slice(start).matchAll(/P?(\d{1,2})\(([A-Za-z,\- ]+)\)/g)) {
    const period = Number(m[1])
    const spec = m[2].replace(/\s/g, '')
    const days =
      spec === 'D'
        ? [0, 1, 2, 3, 4]
        : spec.split(',').flatMap((part) => {
            const [a, b] = part.split('-').map((d) => DAY[d])
            if (a === undefined) return []
            if (b === undefined) return [a]
            return Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i)
          })
    for (const day of days) slots.push({ day, period })
  }
  return slots
}

const DAY_CODES = ['M', 'T', 'W', 'Th', 'F']

/** Inverse of parseSlots: [{day:0,period:4},{day:1,period:4}] → "P4(M-T)" */
export function slotsToText(slots: Slot[]): string {
  const byPeriod = new Map<number, number[]>()
  for (const s of slots) byPeriod.set(s.period, [...(byPeriod.get(s.period) ?? []), s.day])
  return [...byPeriod.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([p, days]) => {
      const d = [...new Set(days)].sort((a, b) => a - b)
      const parts: string[] = []
      for (let i = 0; i < d.length; ) {
        let j = i
        while (j + 1 < d.length && d[j + 1] === d[j] + 1) j++
        parts.push(j > i ? `${DAY_CODES[d[i]]}-${DAY_CODES[d[j]]}` : DAY_CODES[d[i]])
        i = j + 1
      }
      return `P${p}(${parts.join(',')})`
    })
    .join(' ')
}

export interface ClassMeeting {
  courseId: string
  period: number
  start: string
  end: string
}

/** Classes on a weekday (0 = Monday), ordered by period. */
export function meetingsOn(day: number, courses: { id: string; slots: Slot[] }[]): ClassMeeting[] {
  if (day < 0 || day > 4) return []
  const out: ClassMeeting[] = []
  for (const c of courses) {
    for (const s of c.slots) {
      if (s.day !== day) continue
      const p = periodInfo(s.period)
      if (p) out.push({ courseId: c.id, period: s.period, start: p.start, end: p.end })
    }
  }
  return out.sort((a, b) => a.period - b.period)
}
