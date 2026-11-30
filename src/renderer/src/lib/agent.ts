import { addDays, format, isSameDay, parseISO, startOfDay } from 'date-fns'
import type { ChatMessage, ToolDef } from '@shared/types'
import { chat } from './ai'
import { db, uid, type Course, type TaskType } from './db'
import { breakdown, gpa, letterFor, yearRows } from './grading'
import { agentSystem } from './prompts'
import { BELL, LAST_PERIOD_BY_DAY, meetingsOn } from './timetable'
import { weekdayIndex } from './dates'
import { acceptAdmissions, ADMISSIONS_TOOLS, execAdmissions, type AdmissionsProposal } from './admissionsAi'

export interface TaskProposal {
  title: string
  courseId: string | null
  due: string | null
  type: TaskType
}

export interface BlockProposal {
  title: string
  courseId: string | null
  start: string
  end: string
}

export type Proposal =
  | { kind: 'tasks'; items: TaskProposal[]; status: 'pending' | 'accepted' | 'dismissed' }
  | { kind: 'blocks'; items: BlockProposal[]; status: 'pending' | 'accepted' | 'dismissed' }
  | AdmissionsProposal

export const TOOLS: ToolDef[] = [
  {
    type: 'function',
    function: {
      name: 'get_schedule',
      description: 'Classes, free school periods, deadlines and planned study blocks for each day in a date range (max 14 days).',
      parameters: {
        type: 'object',
        properties: { from: { type: 'string', description: 'YYYY-MM-DD' }, to: { type: 'string', description: 'YYYY-MM-DD' } },
        required: ['from', 'to']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'list_tasks',
      description: "The student's to-do items with due dates.",
      parameters: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: ['open', 'done', 'all'] },
          courseId: { type: 'string', description: 'optional course id filter' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_grades',
      description: 'Current-quarter percentage, letter and category breakdown per course, plus quarter and year-to-date GPA.',
      parameters: { type: 'object', properties: { courseId: { type: 'string', description: 'optional, for one course in detail' } } }
    }
  },
  {
    type: 'function',
    function: {
      name: 'search_notes',
      description: "Search the student's notes. Returns titles and relevant excerpts.",
      parameters: {
        type: 'object',
        properties: { query: { type: 'string' }, courseId: { type: 'string' } },
        required: ['query']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_weak_topics',
      description: 'Topics the student got wrong in practice quizzes and has not mastered yet.',
      parameters: { type: 'object', properties: {} }
    }
  },
  {
    type: 'function',
    function: {
      name: 'propose_tasks',
      description: 'Propose new to-do items. They are shown to the student for confirmation.',
      parameters: {
        type: 'object',
        properties: {
          tasks: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                courseId: { type: ['string', 'null'] },
                due: { type: ['string', 'null'], description: 'ISO 8601 with +08:00' },
                type: { type: 'string', enum: ['homework', 'quiz', 'test', 'project', 'reading', 'other'] }
              },
              required: ['title', 'type']
            }
          }
        },
        required: ['tasks']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'propose_study_blocks',
      description: 'Propose study sessions to put in the planner. Shown to the student for confirmation.',
      parameters: {
        type: 'object',
        properties: {
          blocks: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string', description: 'e.g. "复习 Macro Unit 3 乘数"' },
                courseId: { type: ['string', 'null'] },
                start: { type: 'string', description: 'ISO 8601 with +08:00' },
                end: { type: 'string', description: 'ISO 8601 with +08:00' }
              },
              required: ['title', 'start', 'end']
            }
          }
        },
        required: ['blocks']
      }
    }
  }
]

async function currentCourses(): Promise<{ all: Course[]; current: Course[] }> {
  const all = await db.courses.toArray()
  const year = all.map((c) => c.year).sort().at(-1) ?? ''
  const quarter = Math.max(0, ...all.filter((c) => c.year === year).map((c) => c.quarter))
  return { all, current: all.filter((c) => c.year === year && c.quarter === quarter && !c.hidden) }
}

async function coursePct(c: Course): Promise<{ pct: number | null; rows: ReturnType<typeof breakdown>['rows'] }> {
  const [groups, assignments] = await Promise.all([
    db.groups.where('courseId').equals(c.id).toArray(),
    db.assignments.where('courseId').equals(c.id).toArray()
  ])
  const b = breakdown(groups, assignments)
  return { pct: c.scorePct ?? b.pct, rows: b.rows }
}

const iso = (d: string): string => new Date(d).toISOString()

async function exec(name: string, args: Record<string, unknown>, proposals: Proposal[]): Promise<unknown> {
  const admissions = await execAdmissions(name, args, proposals as AdmissionsProposal[])
  if (admissions !== undefined) return admissions
  const { all, current } = await currentCourses()
  const nameOf = (id: string | null | undefined): string | null => (id ? all.find((c) => c.id === id)?.displayName ?? null : null)

  switch (name) {
    case 'get_schedule': {
      const from = startOfDay(parseISO(String(args.from)))
      const to = startOfDay(parseISO(String(args.to)))
      const tasks = await db.tasks.toArray()
      const blocks = await db.blocks.toArray()
      const days: unknown[] = []
      for (let d = from, n = 0; d <= to && n < 14; d = addDays(d, 1), n++) {
        const wd = weekdayIndex(d)
        const classes = meetingsOn(wd, current).map((m) => ({ period: m.period, time: `${m.start}-${m.end}`, course: nameOf(m.courseId) }))
        const taken = new Set(classes.map((c) => c.period))
        const free =
          wd <= 4
            ? BELL.filter((b) => b.kind === 'class' && b.period <= LAST_PERIOD_BY_DAY[wd] && !taken.has(b.period)).map((b) => `P${b.period} ${b.start}-${b.end}`)
            : []
        days.push({
          date: format(d, 'yyyy-MM-dd EEE'),
          classes,
          freePeriods: free,
          due: tasks
            .filter((t) => t.dueAt && isSameDay(new Date(t.dueAt), d))
            .map((t) => ({ title: t.title, course: nameOf(t.courseId), time: format(new Date(t.dueAt!), 'HH:mm'), done: t.done })),
          studyBlocks: blocks
            .filter((b) => isSameDay(new Date(b.start), d))
            .map((b) => ({ title: b.title, time: `${format(new Date(b.start), 'HH:mm')}-${format(new Date(b.end), 'HH:mm')}` }))
        })
      }
      return days
    }
    case 'list_tasks': {
      const status = (args.status as string) ?? 'open'
      return (await db.tasks.toArray())
        .filter((t) => (status === 'all' ? true : status === 'done' ? t.done : !t.done))
        .filter((t) => !args.courseId || t.courseId === args.courseId)
        .sort((a, b) => (a.dueAt ?? '9').localeCompare(b.dueAt ?? '9'))
        .slice(0, 60)
        .map((t) => ({ title: t.title, course: nameOf(t.courseId), courseId: t.courseId, due: t.dueAt ? format(new Date(t.dueAt), 'yyyy-MM-dd EEE HH:mm') : null, type: t.type, done: t.done }))
    }
    case 'get_grades': {
      const list = args.courseId ? current.filter((c) => c.id === args.courseId) : current
      const out: unknown[] = []
      const pcts = new Map<string, number | null>()
      for (const c of current) pcts.set(c.id, (await coursePct(c)).pct)
      for (const c of list) {
        const { pct, rows } = await coursePct(c)
        out.push({
          courseId: c.id,
          course: c.displayName,
          level: c.level,
          credits: c.credits,
          percent: pct === null ? null : Number(pct.toFixed(2)),
          letter: pct === null ? null : letterFor(pct).letter,
          categories: args.courseId
            ? rows.map((r) => ({ name: r.group.name, weight: r.group.weight, average: r.pct === null ? null : Number(r.pct.toFixed(1)), graded: r.graded }))
            : undefined
        })
      }
      const counted = current.filter((c) => c.includeInGpa)
      const q = gpa(counted.map((c) => ({ pct: pcts.get(c.id) ?? null, level: c.level, credits: c.credits })))
      const exams = await db.exams.toArray()
      const year = current[0]?.year ?? ''
      const yr = yearRows(all.filter((c) => c.includeInGpa && !c.hidden), exams, year, (c) => (pcts.has(c.id) ? pcts.get(c.id)! : c.scorePct))
      const y = gpa(yr.map((r) => ({ pct: r.pct, level: r.course.level, credits: r.course.credits })))
      return {
        courses: out,
        quarterGpa: { weighted: q.weighted?.toFixed(2), unweighted: q.unweighted?.toFixed(2) },
        yearToDateGpa: { weighted: y.weighted?.toFixed(2), unweighted: y.unweighted?.toFixed(2) }
      }
    }
    case 'search_notes': {
      const qs = String(args.query ?? '').toLowerCase().split(/\s+/).filter(Boolean)
      const notes = await db.notes.toArray()
      return notes
        .filter((n) => !args.courseId || n.courseId === args.courseId)
        .map((n) => {
          const text = `${n.title}\n${n.markdown}`.toLowerCase()
          const score = qs.reduce((s, q) => s + (text.includes(q) ? 1 : 0), 0)
          return { n, score }
        })
        .filter((x) => x.score > 0 || qs.length === 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 4)
        .map(({ n }) => ({ title: n.title, course: nameOf(n.courseId), excerpt: n.markdown.slice(0, 1500) }))
    }
    case 'get_weak_topics': {
      const ms = (await db.mistakes.toArray()).filter((m) => !m.resolved)
      const map = new Map<string, { topic: string; course: string | null; count: number }>()
      for (const m of ms) {
        const k = `${m.courseId}|${m.topic}`
        const cur = map.get(k) ?? { topic: m.topic, course: nameOf(m.courseId), count: 0 }
        cur.count++
        map.set(k, cur)
      }
      return [...map.values()].sort((a, b) => b.count - a.count)
    }
    case 'propose_tasks': {
      const items = ((args.tasks as TaskProposal[]) ?? []).map((t) => ({
        title: t.title,
        courseId: current.some((c) => c.id === t.courseId) ? t.courseId : null,
        due: t.due ? iso(t.due) : null,
        type: t.type ?? 'other'
      }))
      proposals.push({ kind: 'tasks', items, status: 'pending' })
      return { proposed: items.length, note: 'Shown to the student for confirmation.' }
    }
    case 'propose_study_blocks': {
      const items = ((args.blocks as BlockProposal[]) ?? []).map((b) => ({
        title: b.title,
        courseId: current.some((c) => c.id === b.courseId) ? b.courseId : null,
        start: iso(b.start),
        end: iso(b.end)
      }))
      proposals.push({ kind: 'blocks', items, status: 'pending' })
      return { proposed: items.length, note: 'Shown to the student for confirmation.' }
    }
  }
  return { error: `unknown tool ${name}` }
}

export interface AgentTurn {
  messages: ChatMessage[]
  reply: string
  tools: string[]
  proposals: Proposal[]
}

/** Runs the tool-use loop for one user turn. `history` excludes the system prompt. */
export async function runAgent(history: ChatMessage[], name: string, onTool: (tool: string) => void): Promise<AgentTurn> {
  const { current } = await currentCourses()
  const system: ChatMessage = { role: 'system', content: agentSystem({ name, courses: current }) }
  const messages = [...history]
  const tools: string[] = []
  const proposals: Proposal[] = []
  for (let step = 0; step < 6; step++) {
    const r = await chat({ messages: [system, ...messages], tools: [...TOOLS, ...ADMISSIONS_TOOLS], temperature: 0.3 })
    if (!r.toolCalls.length) {
      messages.push({ role: 'assistant', content: r.content })
      return { messages, reply: r.content, tools, proposals }
    }
    messages.push({ role: 'assistant', content: r.content || null, tool_calls: r.toolCalls })
    for (const call of r.toolCalls) {
      let args: Record<string, unknown> = {}
      try {
        args = JSON.parse(call.function.arguments || '{}')
      } catch {
        /* empty args */
      }
      onTool(call.function.name)
      tools.push(call.function.name)
      const result = await exec(call.function.name, args, proposals).catch((e) => ({ error: String(e) }))
      messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result) })
    }
  }
  const final = await chat({ messages: [system, ...messages] })
  messages.push({ role: 'assistant', content: final.content })
  return { messages, reply: final.content, tools, proposals }
}

export async function acceptProposal(p: Proposal): Promise<void> {
  if (p.kind === 'schools' || p.kind === 'milestones') return acceptAdmissions(p)
  if (p.kind === 'tasks') {
    await db.tasks.bulkAdd(
      p.items.map((t) => ({ id: uid(), title: t.title, courseId: t.courseId, dueAt: t.due, type: t.type, done: false, source: 'agent' as const, createdAt: Date.now() }))
    )
  } else {
    await db.blocks.bulkAdd(
      p.items.map((b) => ({ id: uid(), title: b.title, courseId: b.courseId, start: b.start, end: b.end, source: 'agent' as const, createdAt: Date.now() }))
    )
  }
}
