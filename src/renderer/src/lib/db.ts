import Dexie, { type EntityTable } from 'dexie'

export type Source = 'canvas' | 'manual' | 'demo'
export type CourseLevel = 'regular' | 'honors' | 'ap'

/** day: 0 = Monday … 4 = Friday */
export interface Slot {
  day: number
  period: number
}

export interface Course {
  id: string
  source: Source
  canvasId?: number
  /** original name, e.g. "AP Macroeconomics Q2 - Feng P4(M-W,F)" */
  name: string
  /** quarter-independent identity, e.g. "AP Macroeconomics" */
  baseName: string
  displayName: string
  teacher: string
  /** "2026-2027" */
  year: string
  /** 1–4, 0 when unknown */
  quarter: number
  level: CourseLevel
  credits: number
  includeInGpa: boolean
  hidden: boolean
  color: number
  /** Canvas computed current score; null → compute from assignments */
  scorePct: number | null
  slots: Slot[]
  updatedAt: number
}

export interface AssignmentGroup {
  id: string
  courseId: string
  name: string
  weight: number
  position: number
}

export interface Assignment {
  id: string
  courseId: string
  groupId: string
  name: string
  pointsPossible: number
  dueAt: string | null
  score: number | null
  submitted: boolean
  missing: boolean
  late: boolean
  excused: boolean
  isPlaceholder: boolean
  url?: string
}

export type TaskType = 'homework' | 'quiz' | 'test' | 'project' | 'reading' | 'other'
export type TaskSource = 'canvas' | 'manual' | 'capture' | 'agent' | 'roadmap' | 'demo'

export interface Task {
  id: string
  courseId: string | null
  title: string
  dueAt: string | null
  type: TaskType
  done: boolean
  doneAt?: number
  source: TaskSource
  assignmentId?: string
  note?: string
  createdAt: number
}

export interface StudyBlock {
  id: string
  courseId: string | null
  title: string
  start: string
  end: string
  source: 'agent' | 'manual' | 'demo'
  createdAt: number
}

export interface Note {
  id: string
  courseId: string | null
  title: string
  /** BlockNote document; null until first opened (then parsed from `markdown`) */
  blocks: unknown[] | null
  /** Markdown mirror, used for AI and search */
  markdown: string
  mindmap?: string
  origin: 'manual' | 'photo' | 'demo'
  createdAt: number
  updatedAt: number
}

export interface Question {
  id: string
  stem: string
  choices: string[]
  answer: number
  explanation: string
  topic: string
}

export interface Quiz {
  id: string
  noteId: string | null
  courseId: string | null
  title: string
  questions: Question[]
  createdAt: number
}

export interface Attempt {
  id: string
  quizId: string
  answers: (number | null)[]
  correct: number
  total: number
  createdAt: number
}

export type MistakeCause = 'concept' | 'misread' | 'calculation' | 'memory' | 'careless'

export interface Mistake {
  id: string
  courseId: string | null
  quizId: string
  question: Question
  chosen: number
  topic: string
  cause?: MistakeCause
  analysis?: string
  resolved: boolean
  createdAt: number
}

export type ExamPart = 'B1' | 'E1' | 'B2' | 'E2'

export interface ExamScore {
  /** `${year}|${baseName}|${part}` */
  id: string
  year: string
  baseName: string
  part: ExamPart
  pct: number
}

export interface KV {
  key: string
  value: unknown
}

// ---------- Admissions ----------

export type TestType = 'TOEFL' | 'IELTS' | 'DET' | 'SAT' | 'ACT' | 'AP'

export interface TestScore {
  id: string
  type: TestType
  status: 'taken' | 'planned'
  /** yyyy-MM-dd */
  date: string | null
  total: number | null
  sections: Record<string, number>
  /** AP subject */
  subject?: string
  createdAt: number
}

export interface Activity {
  id: string
  order: number
  category: string
  role: string
  org: string
  description: string
  grades: number[]
  timing: 'school' | 'break' | 'year'
  hoursPerWeek: number
  weeksPerYear: number
  createdAt: number
}

export type HonorLevel = 'school' | 'regional' | 'national' | 'international'

export interface Honor {
  id: string
  order: number
  title: string
  level: HonorLevel
  grades: number[]
  createdAt: number
}

export type Band = 'reach' | 'target' | 'likely'
export type AppStatus = 'considering' | 'applying' | 'submitted' | 'admitted' | 'rejected' | 'waitlisted' | 'deferred'
export type TestPolicy = 'required' | 'optional' | 'blind'

export interface SchoolRound {
  round: string
  /** yyyy-MM-dd */
  deadline: string | null
}

export interface SchoolInfo {
  officialName: string | null
  location: string | null
  /** percent, e.g. 11.5 */
  acceptanceRate: number | null
  satMid50: [number, number] | null
  actMid50: [number, number] | null
  toeflMin: number | null
  ieltsMin: number | null
  testPolicy: TestPolicy | null
  rounds: SchoolRound[]
  essays: string | null
  recommendations: string | null
  interview: string | null
  url: string | null
  source: 'ai' | 'verified'
  asOf: string | null
}

export interface School {
  id: string
  name: string
  country: string
  band: Band | null
  bandSource: 'rule' | 'user' | 'ai'
  round: string | null
  /** yyyy-MM-dd */
  deadline: string | null
  status: AppStatus
  info: SchoolInfo | null
  gap?: string
  notes: string
  createdAt: number
  updatedAt: number
}

export type MilestoneKind = 'test' | 'course' | 'activity' | 'competition' | 'summer' | 'essay' | 'recommendation' | 'application' | 'other'

export interface Milestone {
  id: string
  title: string
  /** yyyy-MM-dd */
  date: string
  kind: MilestoneKind
  detail: string
  schoolId: string | null
  done: boolean
  /** near-term milestones flow into the planner as tasks */
  inPlanner: boolean
  taskId?: string
  source: 'ai' | 'manual' | 'demo'
  createdAt: number
}

export interface Essay {
  id: string
  schoolId: string | null
  title: string
  prompt: string
  wordLimit: number | null
  draft: string
  /** JSON (EssayIdeas) or, for older data, Markdown */
  ideas?: string
  ideasChecked?: number[]
  feedback?: string
  status: 'idea' | 'draft' | 'revising' | 'final'
  createdAt: number
  updatedAt: number
}

export interface AdmissionsProfile {
  gradYear: number
  majors: string[]
  countries: string[]
  preferences: {
    size: 'small' | 'medium' | 'large' | 'any'
    setting: 'urban' | 'suburban' | 'rural' | 'any'
    type: 'university' | 'lac' | 'any'
    aid: boolean
    notes: string
  }
  pastGpa: { year: string; weighted: number | null; unweighted: number | null; credits: number | null }[]
  plannedAps: { subject: string; year: string }[]
  targets: Partial<Record<TestType, number>>
}

export const db = new Dexie('scholar-board') as Dexie & {
  courses: EntityTable<Course, 'id'>
  groups: EntityTable<AssignmentGroup, 'id'>
  assignments: EntityTable<Assignment, 'id'>
  tasks: EntityTable<Task, 'id'>
  blocks: EntityTable<StudyBlock, 'id'>
  notes: EntityTable<Note, 'id'>
  quizzes: EntityTable<Quiz, 'id'>
  attempts: EntityTable<Attempt, 'id'>
  mistakes: EntityTable<Mistake, 'id'>
  exams: EntityTable<ExamScore, 'id'>
  kv: EntityTable<KV, 'key'>
  tests: EntityTable<TestScore, 'id'>
  activities: EntityTable<Activity, 'id'>
  honors: EntityTable<Honor, 'id'>
  schools: EntityTable<School, 'id'>
  milestones: EntityTable<Milestone, 'id'>
  essays: EntityTable<Essay, 'id'>
}

db.version(1).stores({
  courses: 'id, source, baseName, year, quarter',
  groups: 'id, courseId',
  assignments: 'id, courseId, groupId, dueAt',
  tasks: 'id, courseId, dueAt, done, source',
  blocks: 'id, start, courseId',
  notes: 'id, courseId, updatedAt',
  quizzes: 'id, noteId, courseId, createdAt',
  attempts: 'id, quizId, createdAt',
  mistakes: 'id, courseId, quizId, topic, createdAt',
  exams: 'id, year, baseName',
  kv: 'key'
})

// v2: college admissions planning
db.version(2).stores({
  tests: 'id, type, date',
  activities: 'id, order',
  honors: 'id, order',
  schools: 'id, band, status',
  milestones: 'id, date, done',
  essays: 'id, schoolId, updatedAt'
})

export const uid = (): string => crypto.randomUUID()

export async function getKV<T>(key: string, fallback: T): Promise<T> {
  const row = await db.kv.get(key)
  return row ? (row.value as T) : fallback
}

export function setKV(key: string, value: unknown): Promise<string> {
  return db.kv.put({ key, value })
}

/** Wipes academic data (courses, grades, tasks) but keeps notes and practice unless `everything`. */
export async function clearData(everything: boolean): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    for (const t of [db.courses, db.groups, db.assignments, db.tasks, db.blocks, db.exams]) await t.clear()
    if (everything) {
      for (const t of [db.notes, db.quizzes, db.attempts, db.mistakes, db.kv]) await t.clear()
      for (const t of [db.tests, db.activities, db.honors, db.schools, db.milestones, db.essays]) await t.clear()
    }
  })
}
