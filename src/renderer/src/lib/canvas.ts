import type { CanvasRawAssignment, CanvasSyncPayload } from '@shared/types'
import { db, setKV, type Assignment, type AssignmentGroup, type Course, type Task, type TaskType } from './db'
import { defaultCredits, detectLevel } from './grading'
import { parseSlots } from './timetable'

// Turns raw Canvas data into Scholar Board records.

const PLACEHOLDER = /^(Major|Minor|CW|HW)\s*\(Week\s*\d+\)$/i

/** SNA seeds every course with blank weekly placeholders (no due date, no description, no submission). */
export function isPlaceholder(a: CanvasRawAssignment): boolean {
  return (
    PLACEHOLDER.test(a.name.trim()) &&
    !a.dueAt &&
    !a.hasDescription &&
    a.submissionTypes.every((t) => t === 'none')
  )
}

export function parseTerm(term: string): { year: string; quarter: number } {
  const year = term.match(/\d{4}\s*-\s*\d{4}/)?.[0].replace(/\s/g, '') ?? ''
  const quarter = Number(term.match(/Q([1-4])/i)?.[1] ?? 0)
  return { year, quarter }
}

/** "AP Calculus BC Q2 - Harper" → "AP Calculus BC"; "G9 Chemistry(Q4)-XY P1(M-Tu)" → "G9 Chemistry" */
export function baseNameOf(name: string): string {
  return name
    .replace(/\s*\(?\bQ[1-4]\b\)?.*$/i, '')
    .replace(/\s+-\s+.*$/, '')
    .replace(/\s+P\d{1,2}\(.*$/, '')
    .trim()
}

export function teacherOf(name: string): string {
  const m = name.match(/\s-\s*([^()]+?)(?:\s+P\d{1,2}\(|$)/)
  return m ? m[1].trim() : ''
}

export function displayNameOf(baseName: string): string {
  return baseName.replace(/^G\d{1,2}\s+/, '').trim() || baseName
}

function taskTypeOf(name: string): TaskType {
  if (/quiz|check/i.test(name)) return 'quiz'
  if (/test|exam|major|benchmark/i.test(name)) return 'test'
  if (/project|essay|paper/i.test(name)) return 'project'
  if (/read/i.test(name)) return 'reading'
  return 'homework'
}

/** "WangDonglai, - (G10-07(1))" → "WangDonglai" */
export function cleanName(name: string): string {
  const short = name.split(/[,(（]/)[0].replace(/\s+-\s*$/, '').trim()
  return short || name.trim()
}

/** Writes a Canvas sync into the database, keeping user edits (colors, credits, visibility, task state). */
export async function applyCanvasSync(p: CanvasSyncPayload): Promise<{ courses: number; tasks: number }> {
  const existing = new Map((await db.courses.where('source').equals('canvas').toArray()).map((c) => [c.id, c]))
  const existingTasks = new Map((await db.tasks.where('source').equals('canvas').toArray()).map((t) => [t.id, t]))

  const courses: Course[] = []
  const groups: AssignmentGroup[] = []
  const assignments: Assignment[] = []
  const tasks: Task[] = []
  const colorOf = new Map<string, number>()

  // Stable color per baseName across quarters.
  for (const c of existing.values()) colorOf.set(c.baseName, c.color)
  let nextColor = colorOf.size

  for (const raw of p.courses) {
    const id = `canvas:${raw.id}`
    const prev = existing.get(id)
    const { year, quarter } = parseTerm(raw.termName)
    const baseName = baseNameOf(raw.name)
    if (!colorOf.has(baseName)) colorOf.set(baseName, nextColor++ % 8)
    const level = prev?.level ?? detectLevel(raw.name)
    courses.push({
      id,
      source: 'canvas',
      canvasId: raw.id,
      name: raw.name,
      baseName,
      displayName: prev?.displayName ?? displayNameOf(baseName),
      teacher: teacherOf(raw.name),
      year,
      quarter,
      level,
      credits: prev?.credits ?? defaultCredits(baseName, level),
      includeInGpa: prev?.includeInGpa ?? true,
      hidden: prev?.hidden ?? false,
      color: prev?.color ?? colorOf.get(baseName)!,
      scorePct: raw.score,
      slots: prev?.slots?.length ? prev.slots : parseSlots(raw.name),
      updatedAt: p.fetchedAt
    })

    for (const g of p.groups[raw.id] ?? []) {
      const gid = `canvas:g:${g.id}`
      groups.push({ id: gid, courseId: id, name: g.name, weight: g.weight, position: g.position })
      for (const a of g.assignments) {
        const aid = `canvas:a:${a.id}`
        const placeholder = isPlaceholder(a)
        assignments.push({
          id: aid,
          courseId: id,
          groupId: gid,
          name: a.name,
          pointsPossible: a.pointsPossible ?? 0,
          dueAt: a.dueAt,
          score: a.score,
          submitted: a.submitted || a.graded,
          missing: a.missing,
          late: a.late,
          excused: a.excused,
          isPlaceholder: placeholder,
          url: a.htmlUrl
        })
        if (!placeholder && a.dueAt) {
          const tid = `canvas:t:${a.id}`
          const prevTask = existingTasks.get(tid)
          const done = a.submitted || a.graded || (prevTask?.done ?? false)
          tasks.push({
            id: tid,
            courseId: id,
            title: a.name,
            dueAt: a.dueAt,
            type: taskTypeOf(a.name),
            done,
            doneAt: done ? (prevTask?.doneAt ?? Date.now()) : undefined,
            source: 'canvas',
            assignmentId: aid,
            note: prevTask?.note,
            createdAt: prevTask?.createdAt ?? Date.now()
          })
        }
      }
    }
  }

  // Ghost sections: a duplicate course in the same quarter with no score is hidden by default.
  for (const c of courses) {
    if (existing.has(c.id)) continue
    const twin = courses.find(
      (o) => o !== c && o.baseName === c.baseName && o.year === c.year && o.quarter === c.quarter
    )
    if (twin && (c.scorePct === null || c.scorePct === 0) && (twin.scorePct ?? 0) > 0) c.hidden = true
  }

  const syncedIds = new Set(courses.map((c) => c.id))
  await db.transaction('rw', [db.courses, db.groups, db.assignments, db.tasks], async () => {
    const staleCourses = [...existing.keys()].filter((id) => !syncedIds.has(id))
    await db.courses.bulkDelete(staleCourses)
    const syncedCourseIds = courses.filter((c) => p.groups[c.canvasId!]).map((c) => c.id)
    await db.groups.where('courseId').anyOf(syncedCourseIds).delete()
    await db.assignments.where('courseId').anyOf(syncedCourseIds).delete()
    await db.courses.bulkPut(courses)
    await db.groups.bulkPut(groups)
    await db.assignments.bulkPut(assignments)
    await db.tasks.bulkPut(tasks)
  })
  await setKV('profileName', cleanName(p.profile.shortName || p.profile.name))
  await setKV('lastSync', p.fetchedAt)
  await setKV('currentYear', p.currentYear)
  return { courses: courses.length, tasks: tasks.length }
}
