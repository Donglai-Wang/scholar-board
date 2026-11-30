import type { Assignment, AssignmentGroup, Course, CourseLevel, ExamPart, ExamScore } from './db'

// SNA grading policy (confirmed 2026-11-28 from the school's policy tables).

export interface LetterRow {
  letter: string
  min: number
  /** [regular, honors, AP] */
  points: [number, number, number]
}

export const SCALE: LetterRow[] = [
  { letter: 'A+', min: 97, points: [4.0, 4.5, 5.0] },
  { letter: 'A', min: 93, points: [3.9, 4.4, 4.9] },
  { letter: 'A-', min: 90, points: [3.7, 4.2, 4.7] },
  { letter: 'B+', min: 87, points: [3.3, 3.8, 4.3] },
  { letter: 'B', min: 83, points: [3.0, 3.5, 4.0] },
  { letter: 'B-', min: 80, points: [2.7, 3.2, 3.7] },
  { letter: 'C+', min: 77, points: [2.3, 2.8, 3.3] },
  { letter: 'C', min: 73, points: [2.0, 2.5, 3.0] },
  { letter: 'C-', min: 70, points: [1.7, 2.2, 2.7] },
  { letter: 'D+', min: 67, points: [1.3, 1.8, 2.3] },
  { letter: 'D', min: 63, points: [1.0, 1.5, 2.0] },
  { letter: 'D-', min: 60, points: [0.7, 1.2, 1.7] },
  { letter: 'F', min: 0, points: [0, 0, 0] }
]

/** Quarter grade categories and their weights. */
export const CATEGORY_WEIGHTS = [
  { key: 'major', match: /major/i, weight: 30 },
  { key: 'minor', match: /minor/i, weight: 25 },
  { key: 'classwork', match: /class\s*work|^cw/i, weight: 20 },
  { key: 'homework', match: /home\s*work|^hw/i, weight: 15 },
  { key: 'attendance', match: /attend/i, weight: 10 }
] as const

/** Year grade = weighted percentages of these parts, then mapped to a letter. */
export const YEAR_PARTS: { key: string; quarter?: number; exam?: ExamPart; weight: number; semester: 1 | 2 }[] = [
  { key: 'Q1', quarter: 1, weight: 10, semester: 1 },
  { key: 'B1', exam: 'B1', weight: 10, semester: 1 },
  { key: 'Q2', quarter: 2, weight: 10, semester: 1 },
  { key: 'E1', exam: 'E1', weight: 20, semester: 1 },
  { key: 'Q3', quarter: 3, weight: 10, semester: 2 },
  { key: 'B2', exam: 'B2', weight: 10, semester: 2 },
  { key: 'Q4', quarter: 4, weight: 10, semester: 2 },
  { key: 'E2', exam: 'E2', weight: 20, semester: 2 }
]

const LEVEL_INDEX: Record<CourseLevel, 0 | 1 | 2> = { regular: 0, honors: 1, ap: 2 }

/** Percentages are truncated, never rounded: 92.9 → 92 → A-. */
export function letterFor(pct: number): LetterRow {
  const t = Math.floor(pct + 1e-9)
  return SCALE.find((r) => t >= r.min) ?? SCALE[SCALE.length - 1]
}

export function pointsFor(pct: number, level: CourseLevel, weighted: boolean): number {
  const row = letterFor(pct)
  return row.points[weighted ? LEVEL_INDEX[level] : 0]
}

export function detectLevel(name: string): CourseLevel {
  if (/^\s*AP\b/i.test(name)) return 'ap'
  if (/\bhonou?rs\b|\(H\)/i.test(name)) return 'honors'
  return 'regular'
}

/** Default credits per the SNA course catalogue; users can override per course. */
export function defaultCredits(baseName: string, level: CourseLevel): number {
  if (level !== 'regular') return 1
  const g9 = /^G9\b/i.test(baseName)
  const rules: [RegExp, number][] = g9
    ? [
        [/\bMath\b(?!.*Exploration)/i, 2],
        [/English for Academic|EAP/i, 2],
        [/Language and Literature/i, 1],
        [/\bPE\b/i, 1],
        [/Civics|History|Culture/i, 0.5],
        [/Art|Biology|Chemistry|Economics|Music|Physics/i, 0.5]
      ]
    : [
        [/Language and Literature|语文/i, 1],
        [/\bMusic\b|\bArt\b/i, 1],
        [/\bPE\b|Physical Education/i, 1],
        [/Geography|History|Politics|Civics|\bIT\b|STEM/i, 0.25]
      ]
  return rules.find(([re]) => re.test(baseName))?.[1] ?? 1
}

// ---------- Quarter grade from assignments ----------

export interface GroupBreakdown {
  group: AssignmentGroup
  earned: number
  possible: number
  /** 0–100, null when nothing graded yet */
  pct: number | null
  graded: number
  /** share of the course percentage contributed by this group */
  contribution: number | null
}

export function breakdown(
  groups: AssignmentGroup[],
  assignments: Assignment[]
): { rows: GroupBreakdown[]; pct: number | null } {
  const rows = [...groups]
    .sort((a, b) => a.position - b.position)
    .map((group) => {
      const graded = assignments.filter(
        (a) => a.groupId === group.id && a.score !== null && !a.excused && a.pointsPossible > 0
      )
      const earned = graded.reduce((s, a) => s + (a.score ?? 0), 0)
      const possible = graded.reduce((s, a) => s + a.pointsPossible, 0)
      return {
        group,
        earned,
        possible,
        pct: possible > 0 ? (earned / possible) * 100 : null,
        graded: graded.length,
        contribution: null as number | null
      }
    })
  const active = rows.filter((r) => r.pct !== null && r.group.weight > 0)
  const totalWeight = active.reduce((s, r) => s + r.group.weight, 0)
  if (totalWeight === 0) return { rows, pct: null }
  for (const r of active) r.contribution = (r.group.weight * (r.pct ?? 0)) / totalWeight
  const pct = active.reduce((s, r) => s + (r.contribution ?? 0), 0)
  return { rows, pct }
}

/**
 * Average a category needs from now on for the quarter to reach `target`,
 * holding every other category at its current average.
 * Returns null if the category has no weight.
 */
export function requiredAverage(rows: GroupBreakdown[], groupId: string, target: number): number | null {
  const k = rows.find((r) => r.group.id === groupId)
  if (!k || k.group.weight <= 0) return null
  const others = rows.filter((r) => r.group.id !== groupId && r.pct !== null && r.group.weight > 0)
  const w = others.reduce((s, r) => s + r.group.weight, 0) + k.group.weight
  const sum = others.reduce((s, r) => s + r.group.weight * (r.pct ?? 0), 0)
  return (target * w - sum) / k.group.weight
}

// ---------- GPA ----------

export interface GpaInput {
  pct: number | null
  level: CourseLevel
  credits: number
}

export interface GpaResult {
  weighted: number | null
  unweighted: number | null
  credits: number
  count: number
}

export function gpa(rows: GpaInput[]): GpaResult {
  const counted = rows.filter((r) => r.pct !== null && r.credits > 0)
  const credits = counted.reduce((s, r) => s + r.credits, 0)
  if (credits === 0) return { weighted: null, unweighted: null, credits: 0, count: 0 }
  const sum = (weighted: boolean): number =>
    counted.reduce((s, r) => s + pointsFor(r.pct!, r.level, weighted) * r.credits, 0) / credits
  return { weighted: sum(true), unweighted: sum(false), credits, count: counted.length }
}

// ---------- Year-to-date grade ----------

export interface YearPart {
  key: string
  weight: number
  pct: number | null
}

export interface YearRow {
  baseName: string
  course: Course
  parts: YearPart[]
  pct: number | null
}

/** Combine quarter courses (same baseName) and exam scores into year-to-date rows. */
export function yearRows(courses: Course[], exams: ExamScore[], year: string, pctOf: (c: Course) => number | null): YearRow[] {
  const byBase = new Map<string, Course[]>()
  for (const c of courses) {
    if (c.year !== year || c.hidden) continue
    const list = byBase.get(c.baseName) ?? []
    list.push(c)
    byBase.set(c.baseName, list)
  }
  const rows: YearRow[] = []
  for (const [baseName, list] of byBase) {
    const latest = [...list].sort((a, b) => b.quarter - a.quarter)[0]
    const parts = YEAR_PARTS.map((p) => {
      let pct: number | null = null
      if (p.quarter) {
        const c = list.find((x) => x.quarter === p.quarter)
        pct = c ? pctOf(c) : null
      } else {
        pct = exams.find((e) => e.year === year && e.baseName === baseName && e.part === p.exam)?.pct ?? null
      }
      return { key: p.key, weight: p.weight, pct }
    })
    const have = parts.filter((p) => p.pct !== null)
    const w = have.reduce((s, p) => s + p.weight, 0)
    rows.push({
      baseName,
      course: latest,
      parts,
      pct: w > 0 ? have.reduce((s, p) => s + p.weight * (p.pct ?? 0), 0) / w : null
    })
  }
  return rows.sort((a, b) => a.course.displayName.localeCompare(b.course.displayName))
}

export const fmtPct = (v: number | null | undefined, digits = 1): string =>
  v === null || v === undefined ? '—' : v.toFixed(digits)

export const fmtGpa = (v: number | null | undefined): string =>
  v === null || v === undefined ? '—' : v.toFixed(2)
