import type {
  CanvasProfile,
  CanvasRawAssignment,
  CanvasRawCourse,
  CanvasRawGroup,
  CanvasSyncPayload,
  Result
} from '@shared/types'
import { getCanvas } from './secrets'

/* eslint-disable @typescript-eslint/no-explicit-any */

async function getAll(base: string, token: string, path: string): Promise<any[]> {
  let url: string | null = `${base}/api/v1${path}${path.includes('?') ? '&' : '?'}per_page=100`
  const out: any[] = []
  while (url) {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
    if (!res.ok) throw Object.assign(new Error(`${res.status} ${res.statusText}`), { status: res.status })
    const body = await res.json()
    if (Array.isArray(body)) out.push(...body)
    else return [body]
    const next = res.headers.get('link')?.match(/<([^>]+)>;\s*rel="next"/)
    url = next ? next[1] : null
  }
  return out
}

function toError<T>(e: unknown): Result<T> {
  const status = (e as { status?: number }).status
  if (status === 401 || status === 403) return { ok: false, error: 'unauthorized', message: 'Canvas token was rejected' }
  if (status) return { ok: false, error: 'http', message: (e as Error).message }
  return { ok: false, error: 'network', message: e instanceof Error ? e.message : String(e) }
}

function profileOf(u: any): CanvasProfile {
  return { id: u.id, name: u.name ?? '', shortName: u.short_name ?? u.name ?? '' }
}

export async function test(url: string, token: string): Promise<Result<CanvasProfile>> {
  try {
    const [u] = await getAll(url.replace(/\/+$/, ''), token, '/users/self')
    return { ok: true, data: profileOf(u) }
  } catch (e) {
    return toError(e)
  }
}

function assignmentOf(a: any): CanvasRawAssignment {
  const s = a.submission ?? {}
  return {
    id: a.id,
    name: a.name ?? '',
    pointsPossible: a.points_possible ?? null,
    dueAt: a.due_at ?? null,
    hasDescription: Boolean(a.description),
    submissionTypes: a.submission_types ?? [],
    htmlUrl: a.html_url ?? '',
    omitFromFinal: Boolean(a.omit_from_final_grade),
    score: typeof s.score === 'number' ? s.score : null,
    submitted: Boolean(s.submitted_at) || s.workflow_state === 'submitted',
    graded: s.workflow_state === 'graded',
    missing: Boolean(s.missing),
    late: Boolean(s.late),
    excused: Boolean(s.excused)
  }
}

const yearOf = (term: string): string => term.match(/\d{4}\s*-\s*\d{4}/)?.[0].replace(/\s/g, '') ?? ''

async function pool<T, R>(items: T[], size: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length)
  let i = 0
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (i < items.length) {
        const k = i++
        out[k] = await fn(items[k])
      }
    })
  )
  return out
}

export async function sync(): Promise<Result<CanvasSyncPayload>> {
  const { url, token } = getCanvas()
  if (!token) return { ok: false, error: 'not_configured', message: 'Canvas is not connected' }
  try {
    const [me] = await getAll(url, token, '/users/self')
    const raw = await getAll(
      url,
      token,
      '/courses?include[]=total_scores&include[]=term&state[]=available&state[]=completed'
    )
    const courses: CanvasRawCourse[] = raw
      .filter((c) => c && c.id && c.name)
      .map((c) => {
        const e = (c.enrollments ?? []).find((x: any) => x.type === 'student') ?? c.enrollments?.[0] ?? {}
        return {
          id: c.id,
          name: c.name,
          courseCode: c.course_code ?? '',
          termName: (c.term?.name ?? '').trim(),
          score: typeof e.computed_current_score === 'number' ? e.computed_current_score : null,
          grade: e.computed_current_grade ?? null
        }
      })
    const years = courses.map((c) => yearOf(c.termName)).filter(Boolean).sort()
    const currentYear = years[years.length - 1] ?? ''
    const current = courses.filter((c) => yearOf(c.termName) === currentYear)

    const groups: Record<number, CanvasRawGroup[]> = {}
    await pool(current, 4, async (c) => {
      const gs = await getAll(
        url,
        token,
        `/courses/${c.id}/assignment_groups?include[]=assignments&include[]=submission`
      )
      groups[c.id] = gs.map((g: any) => ({
        id: g.id,
        name: g.name ?? '',
        weight: g.group_weight ?? 0,
        position: g.position ?? 0,
        assignments: (g.assignments ?? []).filter((a: any) => a.published !== false).map(assignmentOf)
      }))
    })

    return { ok: true, data: { profile: profileOf(me), courses, groups, currentYear, fetchedAt: Date.now() } }
  } catch (e) {
    return toError(e)
  }
}
