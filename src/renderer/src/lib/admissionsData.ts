import type { TestType } from './db'

// Reference data for admissions planning.

/** AP subjects listed on the SNA website (AP课程). */
export const AP_CATALOG: { en: string; zh: string; group: string }[] = [
  { en: 'AP Seminar', zh: '专题讨论会', group: 'capstone' },
  { en: 'AP Research', zh: '研究', group: 'capstone' },
  { en: 'AP English Language and Composition', zh: '英语语言与写作', group: 'english' },
  { en: 'AP English Literature and Composition', zh: '英语文学与写作', group: 'english' },
  { en: 'AP Precalculus', zh: '预备微积分', group: 'math' },
  { en: 'AP Statistics', zh: '统计学', group: 'math' },
  { en: 'AP Calculus AB', zh: '微积分 AB', group: 'math' },
  { en: 'AP Calculus BC', zh: '微积分 BC', group: 'math' },
  { en: 'AP Computer Science A', zh: '计算机科学 A', group: 'math' },
  { en: 'AP Computer Science Principles', zh: '计算机科学原理', group: 'math' },
  { en: 'AP Physics 1: Algebra-Based', zh: '物理 1：代数基础', group: 'science' },
  { en: 'AP Physics 2: Algebra-Based', zh: '物理 2：代数基础', group: 'science' },
  { en: 'AP Physics C: Mechanics', zh: '物理 C：力学', group: 'science' },
  { en: 'AP Physics C: Electricity and Magnetism', zh: '物理 C：电和磁', group: 'science' },
  { en: 'AP Chemistry', zh: '化学', group: 'science' },
  { en: 'AP Biology', zh: '生物', group: 'science' },
  { en: 'AP Environmental Science', zh: '环境科学', group: 'science' },
  { en: 'AP Psychology', zh: '心理学', group: 'science' },
  { en: 'AP Microeconomics', zh: '微观经济学', group: 'social' },
  { en: 'AP Macroeconomics', zh: '宏观经济学', group: 'social' },
  { en: 'AP World History: Modern', zh: '世界现代史', group: 'social' },
  { en: 'AP United States History', zh: '美国历史', group: 'social' },
  { en: 'AP European History', zh: '欧洲历史', group: 'social' },
  { en: 'AP Human Geography', zh: '人文地理', group: 'social' },
  { en: 'AP Comparative Government and Politics', zh: '比较政府与政策', group: 'social' },
  { en: 'AP United States Government and Politics', zh: '美国政府与政策', group: 'social' },
  { en: 'AP African American Studies', zh: '非洲裔美国人研究', group: 'social' },
  { en: 'AP 2-D Art and Design', zh: '2D 艺术与设计', group: 'arts' },
  { en: 'AP 3-D Art and Design', zh: '3D 艺术与设计', group: 'arts' },
  { en: 'AP Drawing', zh: '绘画', group: 'arts' },
  { en: 'AP Art History', zh: '艺术史', group: 'arts' },
  { en: 'AP Music Theory', zh: '音乐理论', group: 'arts' },
  { en: 'AP Chinese Language and Culture', zh: '中国语言和文化', group: 'languages' },
  { en: 'AP Japanese Language and Culture', zh: '日语和文化', group: 'languages' },
  { en: 'AP French Language and Culture', zh: '法语和文化', group: 'languages' },
  { en: 'AP German Language and Culture', zh: '德语和文化', group: 'languages' },
  { en: 'AP Spanish Language and Culture', zh: '西班牙语和文化', group: 'languages' },
  { en: 'AP Spanish Literature and Culture', zh: '西班牙语文学和文化', group: 'languages' },
  { en: 'AP Italian Language and Culture', zh: '意大利语和文化', group: 'languages' },
  { en: 'AP Latin', zh: '拉丁语', group: 'languages' }
]

export const AP_GROUPS = ['capstone', 'english', 'math', 'science', 'social', 'arts', 'languages'] as const

/** Matches a Canvas course base name ("AP Physics C: Mechanics") to a catalog entry. */
export function apFromCourse(baseName: string): string | null {
  const norm = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, '')
  const n = norm(baseName)
  const hit = AP_CATALOG.find((a) => norm(a.en) === n) ?? AP_CATALOG.find((a) => n.startsWith(norm(a.en)) || norm(a.en).startsWith(n))
  return hit ? hit.en : /^AP\b/i.test(baseName) ? baseName : null
}

/** Common App activity types. */
export const ACTIVITY_TYPES = [
  'Academic',
  'Art',
  'Athletics: Club',
  'Athletics: JV/Varsity',
  'Career Oriented',
  'Community Service (Volunteer)',
  'Computer/Technology',
  'Cultural',
  'Dance',
  'Debate/Speech',
  'Environmental',
  'Family Responsibilities',
  'Foreign Exchange',
  'Foreign Language',
  'Internship',
  'Journalism/Publication',
  'Music: Instrumental',
  'Music: Vocal',
  'Religious',
  'Research',
  'Robotics',
  'School Spirit',
  'Science/Math',
  'Social Justice',
  'Student Govt./Politics',
  'Theater/Drama',
  'Work (Paid)',
  'Other Club/Activity'
]

/** Common App limits. */
export const LIMITS = { activities: 10, honors: 5, description: 150, role: 50, org: 100, honorTitle: 100 }

export interface TestDef {
  type: TestType
  label: string
  max: number
  step: number
  sections: { key: string; label: string; max: number }[]
}

export const TESTS: TestDef[] = [
  {
    type: 'TOEFL',
    label: 'TOEFL iBT',
    max: 120,
    step: 1,
    sections: [
      { key: 'R', label: 'Reading', max: 30 },
      { key: 'L', label: 'Listening', max: 30 },
      { key: 'S', label: 'Speaking', max: 30 },
      { key: 'W', label: 'Writing', max: 30 }
    ]
  },
  {
    type: 'IELTS',
    label: 'IELTS',
    max: 9,
    step: 0.5,
    sections: [
      { key: 'L', label: 'Listening', max: 9 },
      { key: 'R', label: 'Reading', max: 9 },
      { key: 'W', label: 'Writing', max: 9 },
      { key: 'S', label: 'Speaking', max: 9 }
    ]
  },
  { type: 'DET', label: 'Duolingo English Test', max: 160, step: 5, sections: [] },
  {
    type: 'SAT',
    label: 'SAT',
    max: 1600,
    step: 10,
    sections: [
      { key: 'EBRW', label: 'Reading and Writing', max: 800 },
      { key: 'Math', label: 'Math', max: 800 }
    ]
  },
  {
    type: 'ACT',
    label: 'ACT',
    max: 36,
    step: 1,
    sections: [
      { key: 'English', label: 'English', max: 36 },
      { key: 'Math', label: 'Math', max: 36 },
      { key: 'Reading', label: 'Reading', max: 36 },
      { key: 'Science', label: 'Science', max: 36 }
    ]
  },
  { type: 'AP', label: 'AP', max: 5, step: 1, sections: [] }
]

export const testDef = (t: TestType): TestDef => TESTS.find((d) => d.type === t)!

/** Common App personal essay prompts (summaries — check the official wording on commonapp.org). */
export const COMMON_APP_PROMPTS = [
  'A background, identity, interest or talent so meaningful that your application would be incomplete without it.',
  'A challenge, setback or failure you faced, how it affected you, and what you learned.',
  'A time you questioned or challenged a belief or idea, and the outcome.',
  'Something someone did for you that made you happy or thankful in a surprising way, and how it affected you.',
  'An accomplishment, event or realization that sparked personal growth and a new understanding of yourself or others.',
  'A topic, idea or concept you find so engaging that you lose track of time.',
  'An essay on any topic of your choice.'
]

export const COMMON_APP_WORDS = 650
