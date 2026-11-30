import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { db, type Assignment, type AssignmentGroup, type Course } from './db'
import { breakdown, gpa, yearRows, type GpaResult, type YearRow } from './grading'

export function useKV<T>(key: string, fallback: T): T {
  return useLiveQuery(async () => {
    const row = await db.kv.get(key)
    return row ? (row.value as T) : fallback
  }, [key]) ?? fallback
}

export function useAllCourses(): Course[] | undefined {
  return useLiveQuery(() => db.courses.toArray(), [])
}

const levelOrder = { ap: 0, honors: 1, regular: 2 } as const

export function sortCourses(list: Course[]): Course[] {
  return [...list].sort(
    (a, b) => levelOrder[a.level] - levelOrder[b.level] || a.displayName.localeCompare(b.displayName)
  )
}

export interface Term {
  year: string
  quarter: number
}

/** The current school year and the latest quarter that has courses. */
export function useTerm(): Term | undefined {
  const courses = useAllCourses()
  return useMemo(() => {
    if (!courses?.length) return courses ? { year: '', quarter: 0 } : undefined
    const year = courses.map((c) => c.year).sort().at(-1)!
    const quarter = Math.max(...courses.filter((c) => c.year === year).map((c) => c.quarter))
    return { year, quarter }
  }, [courses])
}

/** Visible courses of the current quarter, AP first. */
export function useCurrentCourses(): Course[] | undefined {
  const courses = useAllCourses()
  const term = useTerm()
  return useMemo(() => {
    if (!courses || !term) return undefined
    return sortCourses(courses.filter((c) => c.year === term.year && c.quarter === term.quarter && !c.hidden))
  }, [courses, term])
}

export function useCourseMap(): Map<string, Course> {
  const courses = useAllCourses()
  return useMemo(() => new Map((courses ?? []).map((c) => [c.id, c])), [courses])
}

interface GradeData {
  groups: AssignmentGroup[]
  assignments: Assignment[]
}

export function useGradeData(year?: string): GradeData | undefined {
  return useLiveQuery(async () => {
    if (!year) return { groups: [], assignments: [] }
    const ids = (await db.courses.where('year').equals(year).toArray()).map((c) => c.id)
    const [groups, assignments] = await Promise.all([
      db.groups.where('courseId').anyOf(ids).toArray(),
      db.assignments.where('courseId').anyOf(ids).toArray()
    ])
    return { groups, assignments }
  }, [year])
}

/** Course percentage: Canvas's own score when available, otherwise computed from assignments. */
export function usePercentages(): ((c: Course) => number | null) | undefined {
  const term = useTerm()
  const data = useGradeData(term?.year)
  return useMemo(() => {
    if (!data) return undefined
    const byCourse = new Map<string, number | null>()
    const groupsBy = new Map<string, AssignmentGroup[]>()
    const assignBy = new Map<string, Assignment[]>()
    for (const g of data.groups) groupsBy.set(g.courseId, [...(groupsBy.get(g.courseId) ?? []), g])
    for (const a of data.assignments) assignBy.set(a.courseId, [...(assignBy.get(a.courseId) ?? []), a])
    return (c: Course) => {
      if (c.scorePct !== null) return c.scorePct
      if (!byCourse.has(c.id)) {
        byCourse.set(c.id, breakdown(groupsBy.get(c.id) ?? [], assignBy.get(c.id) ?? []).pct)
      }
      return byCourse.get(c.id) ?? null
    }
  }, [data])
}

export interface GpaSummary {
  quarter: GpaResult
  year: GpaResult
  yearRows: YearRow[]
}

/** GPA for the current quarter and year-to-date, over courses counted in GPA. */
export function useGpaSummary(): GpaSummary | undefined {
  const courses = useAllCourses()
  const term = useTerm()
  const pctOf = usePercentages()
  const exams = useLiveQuery(() => db.exams.toArray(), [])
  return useMemo(() => {
    if (!courses || !term || !pctOf || !exams) return undefined
    const counted = courses.filter((c) => c.includeInGpa && !c.hidden)
    const quarter = gpa(
      counted
        .filter((c) => c.year === term.year && c.quarter === term.quarter)
        .map((c) => ({ pct: pctOf(c), level: c.level, credits: c.credits }))
    )
    const rows = yearRows(counted, exams, term.year, pctOf)
    const year = gpa(rows.map((r) => ({ pct: r.pct, level: r.course.level, credits: r.course.credits })))
    return { quarter, year, yearRows: rows }
  }, [courses, term, pctOf, exams])
}
