import type { ToolDef } from '@shared/types'
import { chatJson } from './ai'
import { apSummary, balance, bestScores, cumulativeGpa, loadProfile, profileSummary, saveSchoolInfo, syncMilestoneTasks } from './admissions'
import { schoolInfoMessages, schoolInfoSchema, type SchoolInfoAI } from './admissionsPrompts'
import { db, uid, type Band, type MilestoneKind, type SchoolInfo } from './db'
import { breakdown, gpa, yearRows } from './grading'

// Admissions data access shared by the Admissions module and Scholar AI.

export function toInfo(r: SchoolInfoAI, source: SchoolInfo['source']): SchoolInfo {
  return {
    officialName: r.officialName,
    location: r.location,
    acceptanceRate: r.acceptanceRate,
    satMid50: r.satMid50,
    actMid50: r.actMid50,
    toeflMin: r.toeflMin,
    ieltsMin: r.ieltsMin,
    testPolicy: r.testPolicy,
    rounds: r.rounds,
    essays: r.essays,
    recommendations: r.recommendations,
    interview: r.interview,
    url: r.url,
    source,
    // the model sometimes reports the target cycle; a future year is not a data year
    asOf: r.asOf && Number(r.asOf.slice(0, 4)) > new Date().getFullYear() ? null : r.asOf
  }
}

/** Current school year's GPA, computed the same way as the Grades page. */
async function currentYearGpa(): Promise<{ year: string; weighted: number | null; unweighted: number | null; credits: number } | null> {
  const all = await db.courses.toArray()
  const year = all.map((c) => c.year).sort().at(-1)
  if (!year) return null
  const counted = all.filter((c) => c.year === year && c.includeInGpa && !c.hidden)
  const pcts = new Map<string, number | null>()
  for (const c of counted) {
    if (c.scorePct !== null) pcts.set(c.id, c.scorePct)
    else {
      const [groups, assignments] = await Promise.all([db.groups.where('courseId').equals(c.id).toArray(), db.assignments.where('courseId').equals(c.id).toArray()])
      pcts.set(c.id, breakdown(groups, assignments).pct)
    }
  }
  const rows = yearRows(counted, await db.exams.toArray(), year, (c) => pcts.get(c.id) ?? null)
  const g = gpa(rows.map((r) => ({ pct: r.pct, level: r.course.level, credits: r.course.credits })))
  return { year, weighted: g.weighted, unweighted: g.unweighted, credits: g.credits }
}

export async function admissionsSnapshot(): Promise<{ summary: string; gradYear: number; best: ReturnType<typeof bestScores> }> {
  const courses = await db.courses.toArray()
  const [profile, tests, activities, honors, current] = await Promise.all([
    loadProfile(courses),
    db.tests.toArray(),
    db.activities.orderBy('order').toArray(),
    db.honors.orderBy('order').toArray(),
    currentYearGpa()
  ])
  const gpaRes = cumulativeGpa(profile.pastGpa, current)
  const aps = apSummary(courses, profile, current?.year ?? '')
  return { summary: profileSummary({ profile, gpa: gpaRes, aps, tests, activities, honors }), gradYear: profile.gradYear, best: bestScores(tests) }
}

/** Asks the AI for a school's admissions facts and stores them as an estimate. */
export async function fetchSchoolInfo(id: string): Promise<void> {
  const school = await db.schools.get(id)
  if (!school) return
  const { gradYear, best } = await admissionsSnapshot()
  const r = await chatJson(schoolInfoMessages(school.name, gradYear), schoolInfoSchema, 0.1)
  if (r.country && !school.country) await db.schools.update(id, { country: r.country })
  await saveSchoolInfo(id, toInfo(r, 'ai'), gradYear, best)
}

// ---------- Scholar AI tools ----------

export interface SchoolProposal {
  name: string
  country: string
  band: Band
  reason: string
}

export interface MilestoneProposal {
  title: string
  date: string
  kind: MilestoneKind
  detail: string
  school: string | null
}

export const ADMISSIONS_TOOLS: ToolDef[] = [
  {
    type: 'function',
    function: {
      name: 'get_admissions_profile',
      description: "The student's college-application profile: cumulative GPA, AP courses and scores, TOEFL/IELTS/SAT/ACT, activities, honors, intended majors and preferences.",
      parameters: { type: 'object', properties: {} }
    }
  },
  {
    type: 'function',
    function: {
      name: 'list_target_schools',
      description: "The student's college list with band (reach/target/likely), application round, deadline, status and key admissions figures (AI estimates unless verified).",
      parameters: { type: 'object', properties: {} }
    }
  },
  {
    type: 'function',
    function: {
      name: 'propose_schools',
      description: 'Propose universities to add to the college list. Shown to the student for confirmation.',
      parameters: {
        type: 'object',
        properties: {
          schools: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string', description: 'official English name' },
                country: { type: 'string' },
                band: { type: 'string', enum: ['reach', 'target', 'likely'] },
                reason: { type: 'string', description: 'one sentence, in the reply language' }
              },
              required: ['name', 'band', 'reason']
            }
          }
        },
        required: ['schools']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'propose_milestones',
      description: 'Propose milestones for the college-admissions roadmap (tests, courses, activities, essays, recommendations, deadlines). Shown to the student for confirmation; near-term ones then appear in the planner.',
      parameters: {
        type: 'object',
        properties: {
          milestones: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                date: { type: 'string', description: 'YYYY-MM-DD' },
                kind: { type: 'string', enum: ['test', 'course', 'activity', 'competition', 'summer', 'essay', 'recommendation', 'application', 'other'] },
                detail: { type: 'string' },
                school: { type: ['string', 'null'] }
              },
              required: ['title', 'date', 'kind', 'detail']
            }
          }
        },
        required: ['milestones']
      }
    }
  }
]

export type AdmissionsProposal =
  | { kind: 'schools'; items: SchoolProposal[]; status: 'pending' | 'accepted' | 'dismissed' }
  | { kind: 'milestones'; items: MilestoneProposal[]; status: 'pending' | 'accepted' | 'dismissed' }

/** Returns undefined when `name` is not an admissions tool. */
export async function execAdmissions(name: string, args: Record<string, unknown>, proposals: AdmissionsProposal[]): Promise<unknown> {
  switch (name) {
    case 'get_admissions_profile':
      return { profile: (await admissionsSnapshot()).summary }
    case 'list_target_schools': {
      const schools = await db.schools.toArray()
      return {
        balance: balance(schools),
        schools: schools.map((s) => ({
          name: s.name,
          band: s.band,
          round: s.round,
          deadline: s.deadline,
          status: s.status,
          acceptanceRate: s.info?.acceptanceRate ?? null,
          satMid50: s.info?.satMid50 ?? null,
          testPolicy: s.info?.testPolicy ?? null,
          data: s.info ? (s.info.source === 'verified' ? 'verified from official page' : `AI estimate (${s.info.asOf ?? 'unknown year'})`) : 'not filled'
        }))
      }
    }
    case 'propose_schools': {
      const items = ((args.schools as SchoolProposal[]) ?? []).map((s) => ({ name: s.name, country: s.country ?? '美国', band: s.band ?? 'target', reason: s.reason ?? '' }))
      proposals.push({ kind: 'schools', items, status: 'pending' })
      return { proposed: items.length, note: 'Shown to the student for confirmation.' }
    }
    case 'propose_milestones': {
      const today = new Date().toISOString().slice(0, 10)
      const items = ((args.milestones as MilestoneProposal[]) ?? [])
        .filter((m) => /^\d{4}-\d{2}-\d{2}$/.test(m.date) && m.date >= today)
        .map((m) => ({ title: m.title, date: m.date, kind: m.kind ?? 'other', detail: m.detail ?? '', school: m.school ?? null }))
      proposals.push({ kind: 'milestones', items, status: 'pending' })
      return { proposed: items.length, note: 'Shown to the student for confirmation.' }
    }
  }
  return undefined
}

export async function acceptAdmissions(p: AdmissionsProposal): Promise<void> {
  if (p.kind === 'schools') {
    const ids: string[] = []
    for (const s of p.items) {
      const id = uid()
      ids.push(id)
      await db.schools.add({ id, name: s.name, country: s.country, band: s.band, bandSource: 'ai', round: null, deadline: null, status: 'considering', info: null, notes: s.reason, createdAt: Date.now(), updatedAt: Date.now() })
    }
    // Fill in school data in the background.
    ;(async () => {
      for (const id of ids) await fetchSchoolInfo(id).catch(() => undefined)
    })()
    return
  }
  const schools = await db.schools.toArray()
  const match = (n: string | null): string | null => {
    if (!n) return null
    const l = n.toLowerCase()
    return schools.find((s) => s.name.toLowerCase() === l || s.name.toLowerCase().includes(l) || l.includes(s.name.toLowerCase()))?.id ?? null
  }
  await db.milestones.bulkAdd(
    p.items.map((m) => ({ id: uid(), title: m.title, date: m.date, kind: m.kind, detail: m.detail, schoolId: match(m.school), done: false, inPlanner: true, source: 'ai' as const, createdAt: Date.now() }))
  )
  await syncMilestoneTasks()
}
