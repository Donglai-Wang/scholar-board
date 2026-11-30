import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns'
import {
  db,
  getKV,
  setKV,
  uid,
  type Activity,
  type AdmissionsProfile,
  type AppStatus,
  type Band,
  type Course,
  type Honor,
  type MilestoneKind,
  type School,
  type SchoolInfo,
  type TaskType,
  type TestScore,
  type TestType
} from './db'
import { apFromCourse } from './admissionsData'

// ---------- Profile ----------

export const PROFILE_KEY = 'admissions.profile'

export function defaultProfile(gradYear: number): AdmissionsProfile {
  return {
    gradYear,
    majors: [],
    countries: ['美国'],
    preferences: { size: 'any', setting: 'any', type: 'any', aid: false, notes: '' },
    pastGpa: [],
    plannedAps: [],
    targets: {}
  }
}

/** "G10 …" courses in 2026-2027 → class of 2029. Falls back to three years out. */
export function guessGradYear(courses: Course[], now = new Date()): number {
  const year = courses.map((c) => c.year).sort().at(-1)
  const endYear = year ? Number(year.split('-')[1]) : schoolYearEnd(now)
  const grade = courses
    .filter((c) => c.year === year)
    .map((c) => Number(c.baseName.match(/^G(\d{1,2})\b/)?.[1]))
    .find((g) => g >= 9 && g <= 12)
  return endYear + (12 - (grade ?? 10))
}

/** The calendar year in which the current school year ends (school year runs Aug–Jun). */
export const schoolYearEnd = (d = new Date()): number => (d.getMonth() >= 7 ? d.getFullYear() + 1 : d.getFullYear())

export function gradeLevel(gradYear: number, d = new Date()): number {
  return 12 - (gradYear - schoolYearEnd(d))
}

export async function loadProfile(courses: Course[]): Promise<AdmissionsProfile> {
  const saved = await getKV<AdmissionsProfile | null>(PROFILE_KEY, null)
  return saved ? { ...defaultProfile(saved.gradYear), ...saved } : defaultProfile(guessGradYear(courses))
}

export const saveProfile = (p: AdmissionsProfile): Promise<string> => setKV(PROFILE_KEY, p)

// ---------- GPA ----------

export interface CumulativeGpa {
  weighted: number | null
  unweighted: number | null
  years: { year: string; weighted: number | null; unweighted: number | null; credits: number; current: boolean }[]
}

/** Credit-weighted across past years (entered from report cards) and the current year (computed). */
export function cumulativeGpa(
  past: AdmissionsProfile['pastGpa'],
  current: { year: string; weighted: number | null; unweighted: number | null; credits: number } | null
): CumulativeGpa {
  const years = past
    .filter((p) => p.year !== current?.year)
    .map((p) => ({ year: p.year, weighted: p.weighted, unweighted: p.unweighted, credits: p.credits ?? 1, current: false }))
  if (current) years.push({ ...current, current: true })
  years.sort((a, b) => a.year.localeCompare(b.year))
  const avg = (k: 'weighted' | 'unweighted'): number | null => {
    const rows = years.filter((y) => y[k] !== null && y.credits > 0)
    const c = rows.reduce((s, y) => s + y.credits, 0)
    return c ? rows.reduce((s, y) => s + (y[k] as number) * y.credits, 0) / c : null
  }
  return { weighted: avg('weighted'), unweighted: avg('unweighted'), years }
}

// ---------- Courses ----------

export interface ApSummary {
  taken: { subject: string; year: string; inProgress: boolean }[]
  planned: { subject: string; year: string }[]
}

export function apSummary(courses: Course[], profile: AdmissionsProfile, currentYear: string): ApSummary {
  const seen = new Map<string, { subject: string; year: string; inProgress: boolean }>()
  for (const c of courses) {
    if (c.level !== 'ap' || c.hidden) continue
    const subject = apFromCourse(c.baseName)
    if (!subject || seen.has(subject)) continue
    seen.set(subject, { subject, year: c.year, inProgress: c.year === currentYear })
  }
  const taken = [...seen.values()].sort((a, b) => a.year.localeCompare(b.year) || a.subject.localeCompare(b.subject))
  const planned = profile.plannedAps.filter((p) => !seen.has(p.subject))
  return { taken, planned }
}

// ---------- Tests ----------

export interface BestScore {
  type: TestType
  total: number
  sections?: Record<string, number>
  /** SAT/ACT superscore or TOEFL MyBest */
  combined?: number
  attempts: number
}

export function bestScores(tests: TestScore[]): Partial<Record<TestType, BestScore>> {
  const out: Partial<Record<TestType, BestScore>> = {}
  const taken = tests.filter((t) => t.status === 'taken' && t.total !== null)
  for (const type of ['TOEFL', 'IELTS', 'DET', 'SAT', 'ACT'] as TestType[]) {
    const list = taken.filter((t) => t.type === type)
    if (!list.length) continue
    const top = list.reduce((a, b) => ((b.total ?? 0) > (a.total ?? 0) ? b : a))
    const best: BestScore = { type, total: top.total!, sections: top.sections, attempts: list.length }
    const keys = [...new Set(list.flatMap((t) => Object.keys(t.sections)))]
    if (keys.length && list.length > 1) {
      const maxOf = (k: string): number => Math.max(...list.map((t) => t.sections[k] ?? 0))
      if (type === 'SAT') best.combined = keys.reduce((s, k) => s + maxOf(k), 0)
      if (type === 'TOEFL') best.combined = keys.reduce((s, k) => s + maxOf(k), 0)
      if (type === 'ACT') best.combined = Math.round(keys.reduce((s, k) => s + maxOf(k), 0) / keys.length)
    }
    out[type] = best
  }
  return out
}

/** Highest number a school would see for a test (superscore when it exists). */
export const effective = (b?: BestScore): number | null => (b ? Math.max(b.total, b.combined ?? 0) : null)

// ---------- Bands ----------

export interface BandResult {
  band: Band
  /** i18n key under admissions.bandWhy */
  why: 'selective' | 'aboveRange' | 'inRange' | 'belowRange' | 'noTestHigh' | 'noTestMid' | 'noTestLow' | 'noData'
  params: Record<string, string | number>
  lowConfidence: boolean
}

/**
 * Transparent banding rule (no admission percentages):
 * - acceptance < 15% → reach for everyone
 * - otherwise compare SAT (or ACT) with the school's middle 50%
 * - without a test score, fall back to acceptance rate (low confidence)
 */
export function bandFor(info: SchoolInfo | null, best: Partial<Record<TestType, BestScore>>): BandResult | null {
  if (!info) return null
  const rate = info.acceptanceRate
  if (rate !== null && rate < 15) return { band: 'reach', why: 'selective', params: { rate }, lowConfidence: false }
  const sat = effective(best.SAT)
  const act = effective(best.ACT)
  const range = sat !== null && info.satMid50 ? { score: sat, r: info.satMid50, test: 'SAT' } : act !== null && info.actMid50 ? { score: act, r: info.actMid50, test: 'ACT' } : null
  if (range && info.testPolicy !== 'blind') {
    const [lo, hi] = range.r
    const params = { test: range.test, score: range.score, lo, hi }
    if (range.score >= hi) return { band: rate !== null && rate >= 40 ? 'likely' : 'target', why: 'aboveRange', params, lowConfidence: false }
    if (range.score >= lo) return { band: 'target', why: 'inRange', params, lowConfidence: false }
    return { band: 'reach', why: 'belowRange', params, lowConfidence: false }
  }
  if (rate === null) return { band: 'target', why: 'noData', params: {}, lowConfidence: true }
  if (rate >= 50) return { band: 'likely', why: 'noTestHigh', params: { rate }, lowConfidence: true }
  if (rate >= 25) return { band: 'target', why: 'noTestMid', params: { rate }, lowConfidence: true }
  return { band: 'reach', why: 'noTestLow', params: { rate }, lowConfidence: true }
}

export interface Balance {
  reach: number
  target: number
  likely: number
  advice: 'ok' | 'empty' | 'tooFew' | 'needLikely' | 'tooManyReach'
}

const ACTIVE: AppStatus[] = ['considering', 'applying', 'submitted']

export function balance(schools: School[]): Balance {
  const list = schools.filter((s) => ACTIVE.includes(s.status))
  const n = (b: Band): number => list.filter((s) => s.band === b).length
  const r = { reach: n('reach'), target: n('target'), likely: n('likely') }
  let advice: Balance['advice'] = 'ok'
  if (!list.length) advice = 'empty'
  else if (r.likely < 2) advice = 'needLikely'
  else if (r.reach > list.length * 0.6) advice = 'tooManyReach'
  else if (list.length < 6) advice = 'tooFew'
  return { ...r, advice }
}

/** Earliest upcoming deadline among schools still in play. */
export function nextDeadline(schools: School[], now = new Date()): { school: School; date: string; days: number } | null {
  const upcoming = schools
    .filter((s) => ACTIVE.includes(s.status) && s.status !== 'submitted' && s.deadline)
    .map((s) => ({ school: s, date: s.deadline!, days: differenceInCalendarDays(parseISO(s.deadline!), now) }))
    .filter((x) => x.days >= 0)
    .sort((a, b) => a.days - b.days)
  return upcoming[0] ?? null
}

/** Turns "11-01" (month-day from AI) into a concrete date in the application season. */
export function seasonDate(md: string | null, gradYear: number): string | null {
  if (!md) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(md)) return md
  const m = md.match(/^(\d{1,2})-(\d{1,2})$/)
  if (!m) return null
  const month = Number(m[1])
  const year = month >= 7 ? gradYear - 1 : gradYear
  return `${year}-${String(month).padStart(2, '0')}-${String(Number(m[2])).padStart(2, '0')}`
}

/** Picks the student's round: the earliest binding/early round if any, else the first listed. */
export function defaultRound(info: SchoolInfo): { round: string | null; deadline: string | null } {
  const order = ['ED', 'REA', 'SCEA', 'EA', 'ED2', 'RD', 'UC']
  const sorted = [...info.rounds].sort((a, b) => {
    const ia = order.findIndex((o) => a.round.toUpperCase().startsWith(o))
    const ib = order.findIndex((o) => b.round.toUpperCase().startsWith(o))
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)
  })
  const rd = sorted.find((r) => /^RD|REGULAR|UC/i.test(r.round)) ?? sorted[0]
  return { round: rd?.round ?? null, deadline: rd?.deadline ?? null }
}

// ---------- Profile summary for prompts ----------

export function profileSummary(opts: {
  profile: AdmissionsProfile
  gpa: CumulativeGpa
  aps: ApSummary
  tests: TestScore[]
  activities: Activity[]
  honors: Honor[]
  now?: Date
}): string {
  const { profile, gpa, aps, tests, activities, honors } = opts
  const best = bestScores(tests)
  const f = (v: number | null): string => (v === null ? 'n/a' : v.toFixed(2))
  const planned = tests.filter((t) => t.status === 'planned').map((t) => `${t.type}${t.subject ? ` ${t.subject}` : ''} on ${t.date ?? 'TBD'}`)
  const apScores = tests.filter((t) => t.type === 'AP' && t.status === 'taken').map((t) => `${t.subject}: ${t.total}`)
  return [
    `Grade ${gradeLevel(profile.gradYear, opts.now)} (class of ${profile.gradYear}), international AP school in Suzhou, China (no class rank).`,
    `Intended majors: ${profile.majors.join(', ') || 'undecided'}. Target countries: ${profile.countries.join(', ') || 'US'}.`,
    `Preferences: size ${profile.preferences.size}, setting ${profile.preferences.setting}, type ${profile.preferences.type}, needs financial aid: ${profile.preferences.aid ? 'yes' : 'no'}${profile.preferences.notes ? `, notes: ${profile.preferences.notes}` : ''}.`,
    `Cumulative GPA: weighted ${f(gpa.weighted)}, unweighted ${f(gpa.unweighted)} (school scale: A+ 4.0, AP +1.0). By year: ${gpa.years.map((y) => `${y.year} W ${f(y.weighted)} / UW ${f(y.unweighted)}${y.current ? ' (in progress)' : ''}`).join('; ')}.`,
    `AP courses taken/in progress: ${aps.taken.map((a) => `${a.subject} (${a.year}${a.inProgress ? ', in progress' : ''})`).join('; ') || 'none'}. Planned: ${aps.planned.map((a) => `${a.subject} (${a.year})`).join('; ') || 'none'}.`,
    `AP exam scores: ${apScores.join('; ') || 'none yet'}.`,
    `Test scores: ${Object.values(best).map((b) => `${b!.type} ${b!.total}${b!.combined && b!.combined > b!.total ? ` (superscore/MyBest ${b!.combined})` : ''}`).join('; ') || 'none yet'}. Targets: ${Object.entries(profile.targets).map(([k, v]) => `${k} ${v}`).join(', ') || 'not set'}. Planned tests: ${planned.join('; ') || 'none'}.`,
    `Activities (${activities.length}):\n${activities.map((a, i) => `${i + 1}. [${a.category}] ${a.role} — ${a.org}: ${a.description} (grades ${a.grades.join('/')}, ${a.hoursPerWeek} h/wk, ${a.weeksPerYear} wk/yr)`).join('\n') || 'none'}`,
    `Honors: ${honors.map((h) => `${h.title} (${h.level}, grade ${h.grades.join('/')})`).join('; ') || 'none'}.`
  ].join('\n')
}

// ---------- Roadmap ↔ planner ----------

const TASK_TYPE: Record<MilestoneKind, TaskType> = {
  test: 'test',
  course: 'other',
  activity: 'project',
  competition: 'test',
  summer: 'project',
  essay: 'project',
  recommendation: 'other',
  application: 'project',
  other: 'other'
}

/** Milestones in the planner become tasks once they are within `horizon` days; done state syncs both ways. */
export async function syncMilestoneTasks(horizon = 45, now = new Date()): Promise<void> {
  const milestones = await db.milestones.toArray()
  const limit = format(addDays(now, horizon), 'yyyy-MM-dd')
  for (const m of milestones) {
    if (m.taskId) {
      const task = await db.tasks.get(m.taskId)
      if (!task) await db.milestones.update(m.id, { taskId: undefined, inPlanner: false })
      else if (task.done !== m.done) await db.milestones.update(m.id, { done: task.done })
      continue
    }
    if (!m.inPlanner || m.done || m.date > limit) continue
    const taskId = uid()
    await db.tasks.add({
      id: taskId,
      courseId: null,
      title: m.title,
      dueAt: new Date(`${m.date}T23:59:00`).toISOString(),
      type: TASK_TYPE[m.kind],
      done: false,
      source: 'roadmap',
      note: m.detail,
      createdAt: Date.now()
    })
    await db.milestones.update(m.id, { taskId })
  }
}

/** Semester bucket for the roadmap: fall = Sep–Jan, spring = Feb–Jun, summer = Jul–Aug (named after the grade just finished). */
export function semesterOf(date: string, gradYear: number): { key: string; grade: number; term: 'fall' | 'spring' | 'summer'; year: number } {
  const d = parseISO(date)
  const m = d.getMonth()
  if (m === 6 || m === 7) {
    const y = d.getFullYear()
    return { key: `${y}-3`, grade: 12 - (gradYear - y), term: 'summer', year: y }
  }
  const end = m >= 8 ? d.getFullYear() + 1 : d.getFullYear()
  const term = m >= 8 || m === 0 ? 'fall' : 'spring'
  return { key: `${end}-${term === 'fall' ? 1 : 2}`, grade: 12 - (gradYear - end), term, year: end }
}

export async function saveSchoolInfo(id: string, info: SchoolInfo, gradYear: number, best: Partial<Record<TestType, BestScore>>): Promise<void> {
  const school = await db.schools.get(id)
  if (!school) return
  const fixed: SchoolInfo = { ...info, rounds: info.rounds.map((r) => ({ ...r, deadline: seasonDate(r.deadline, gradYear) })) }
  const pick = school.round ? fixed.rounds.find((r) => r.round === school.round) ?? defaultRound(fixed) : defaultRound(fixed)
  const band = school.bandSource === 'user' ? null : bandFor(fixed, best)
  await db.schools.update(id, {
    info: fixed,
    round: pick.round,
    deadline: pick.deadline,
    ...(band ? { band: band.band, bandSource: 'rule' as const } : {}),
    updatedAt: Date.now()
  })
}

/** Re-applies the banding rule to every school whose band was not set by hand (after new test scores). */
export async function rebandAll(): Promise<void> {
  const best = bestScores(await db.tests.toArray())
  for (const s of await db.schools.toArray()) {
    if (s.bandSource === 'user') continue
    const b = bandFor(s.info, best)
    if (b && b.band !== s.band) await db.schools.update(s.id, { band: b.band, bandSource: 'rule' })
  }
}
