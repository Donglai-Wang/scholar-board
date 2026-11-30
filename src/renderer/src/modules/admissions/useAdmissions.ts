import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import {
  apSummary,
  bestScores,
  cumulativeGpa,
  defaultProfile,
  guessGradYear,
  profileSummary,
  PROFILE_KEY,
  type ApSummary,
  type BestScore,
  type CumulativeGpa
} from '../../lib/admissions'
import { db, type Activity, type AdmissionsProfile, type Essay, type Honor, type Milestone, type School, type TestScore, type TestType } from '../../lib/db'
import { useAllCourses, useGpaSummary, useTerm } from '../../lib/hooks'

export interface AdmissionsData {
  profile: AdmissionsProfile
  saved: boolean
  tests: TestScore[]
  activities: Activity[]
  honors: Honor[]
  schools: School[]
  milestones: Milestone[]
  essays: Essay[]
  gpa: CumulativeGpa
  aps: ApSummary
  best: Partial<Record<TestType, BestScore>>
  summary: string
}

export function useAdmissions(): AdmissionsData | undefined {
  const courses = useAllCourses()
  const term = useTerm()
  const gpaSummary = useGpaSummary()
  const raw = useLiveQuery(async () => {
    const [profileRow, tests, activities, honors, schools, milestones, essays] = await Promise.all([
      db.kv.get(PROFILE_KEY),
      db.tests.toArray(),
      db.activities.orderBy('order').toArray(),
      db.honors.orderBy('order').toArray(),
      db.schools.toArray(),
      db.milestones.orderBy('date').toArray(),
      db.essays.orderBy('updatedAt').reverse().toArray()
    ])
    return { profile: (profileRow?.value as AdmissionsProfile | undefined) ?? null, tests, activities, honors, schools, milestones, essays }
  }, [])

  return useMemo(() => {
    if (!raw || !courses || !term || !gpaSummary) return undefined
    const profile = raw.profile ? { ...defaultProfile(raw.profile.gradYear), ...raw.profile } : defaultProfile(guessGradYear(courses))
    const current = term.year
      ? { year: term.year, weighted: gpaSummary.year.weighted, unweighted: gpaSummary.year.unweighted, credits: gpaSummary.year.credits }
      : null
    const gpa = cumulativeGpa(profile.pastGpa, current)
    const aps = apSummary(courses, profile, term.year)
    const best = bestScores(raw.tests)
    const summary = profileSummary({ profile, gpa, aps, tests: raw.tests, activities: raw.activities, honors: raw.honors })
    return { ...raw, profile, saved: !!raw.profile, gpa, aps, best, summary }
  }, [raw, courses, term, gpaSummary])
}

export interface Check {
  key: 'majors' | 'gpa' | 'aps' | 'english' | 'satAct' | 'activities' | 'honors' | 'schools' | 'roadmap'
  ok: boolean
  view: 'profile' | 'schools' | 'roadmap'
}

/** What the profile still lacks; drives the completeness bar and the "missing" tags. */
export function completenessChecks(d: AdmissionsData): Check[] {
  return [
    { key: 'majors', ok: d.profile.majors.length > 0, view: 'profile' },
    { key: 'gpa', ok: d.gpa.weighted !== null, view: 'profile' },
    { key: 'aps', ok: d.aps.taken.length + d.aps.planned.length > 0, view: 'profile' },
    { key: 'english', ok: d.tests.some((t) => t.status === 'taken' && ['TOEFL', 'IELTS', 'DET'].includes(t.type)), view: 'profile' },
    { key: 'satAct', ok: d.tests.some((t) => ['SAT', 'ACT'].includes(t.type)), view: 'profile' },
    { key: 'activities', ok: d.activities.length >= 5, view: 'profile' },
    { key: 'honors', ok: d.honors.length > 0, view: 'profile' },
    { key: 'schools', ok: d.schools.length >= 6, view: 'schools' },
    { key: 'roadmap', ok: d.milestones.length > 0, view: 'roadmap' }
  ]
}

/** 0–100: how much of the profile is filled in. */
export function completeness(d: AdmissionsData): number {
  const checks = completenessChecks(d)
  return Math.round((checks.filter((c) => c.ok).length / checks.length) * 100)
}
