import { addDays, setHours, setMinutes, startOfWeek, subWeeks } from 'date-fns'
import {
  clearData,
  db,
  setKV,
  uid,
  type Assignment,
  type AssignmentGroup,
  type Attempt,
  type Course,
  type ExamScore,
  type Mistake,
  type Note,
  type Quiz,
  type Task
} from './db'
import { defaultCredits, detectLevel } from './grading'
import { parseSlots } from './timetable'
import { seedAdmissionsDemo } from './demoAdmissions'

// Fictional student for demos, screenshots and contest review. No real people or grades.

const YEAR = '2026-2027'

interface DemoCourse {
  key: string
  name: string
  teacher: string
  slot: string
  skill: number
  units: string[]
}

const COURSES: DemoCourse[] = [
  { key: 'calc', name: 'AP Calculus BC', teacher: 'Ms. Harper', slot: 'P1(T-F)', skill: 95, units: ['Limits', 'Derivatives', 'Chain Rule', 'Integration by Parts', 'Series'] },
  { key: 'csa', name: 'AP Computer Science A', teacher: 'Mr. Doyle', slot: 'P7(M-Th)', skill: 96, units: ['Classes', 'Constructors', 'Array Traversal', 'Array Algorithms', 'ArrayList'] },
  { key: 'lang', name: 'AP English Language and Composition', teacher: 'Ms. Reyes', slot: 'P2(M,W-F)', skill: 91, units: ['Rhetorical Situation', 'Claims and Evidence', 'Reasoning', 'Synthesis', 'Argument'] },
  { key: 'macro', name: 'AP Macroeconomics', teacher: 'Mr. Feng', slot: 'P4(M-W,F)', skill: 88, units: ['Basic Concepts', 'Economic Indicators', 'National Income', 'Fiscal Policy', 'Money'] },
  { key: 'micro', name: 'AP Microeconomics', teacher: 'Mr. Feng', slot: 'P3(M-T,Th-F)', skill: 85, units: ['Scarcity', 'Supply and Demand', 'Production Costs', 'Perfect Competition', 'Monopoly'] },
  { key: 'phys', name: 'AP Physics C: Mechanics', teacher: 'Dr. Wu', slot: 'P8(M-T,Th-F)', skill: 93, units: ['Kinematics', "Newton's Laws", 'Work and Energy', 'Momentum', 'Rotation'] },
  { key: 'geo', name: 'G10 Chinese Geography', teacher: 'Ms. Zhou', slot: 'P9(W)', skill: 90, units: ['地球运动', '大气环境', '水循环'] },
  { key: 'his', name: 'G10 Chinese History', teacher: 'Mr. Shen', slot: 'P3(W)', skill: 94, units: ['先秦', '秦汉', '隋唐'] },
  { key: 'it', name: 'G10 Chinese IT/STEM', teacher: 'Mr. Lu', slot: 'P2(T)', skill: 97, units: ['Python 基础', '数据处理'] },
  { key: 'cll', name: 'G10 Chinese Language and Literature', teacher: 'Ms. Tang', slot: 'P1(M) 7(F)', skill: 87, units: ['现代文阅读', '古诗文', '议论文写作'] },
  { key: 'pol', name: 'G10 Chinese Politics', teacher: 'Ms. Gao', slot: 'P9(M-T)', skill: 92, units: ['经济与社会', '政治与法治'] },
  { key: 'music', name: 'G10 Music', teacher: 'Ms. Lin', slot: 'P4(Th)', skill: 95, units: ['音乐鉴赏'] },
  { key: 'pe', name: 'G10 PE', teacher: 'Mr. Qian', slot: 'P8(W) 9(Th)', skill: 96, units: ['体能'] }
]

const GROUPS = [
  { name: 'Major Assessments', weight: 30 },
  { name: 'Minor Assessments', weight: 25 },
  { name: 'Classwork', weight: 20 },
  { name: 'Homework', weight: 15 },
  { name: 'Attendance', weight: 10 }
]

function rng(seed: number): () => number {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const at = (d: Date, h: number, m = 0): string => setMinutes(setHours(d, h), m).toISOString()

/** Next school day at or after `from + offset` days. */
function schoolDay(from: Date, offset: number): Date {
  let d = addDays(from, offset)
  while (d.getDay() === 0 || d.getDay() === 6) d = addDays(d, 1)
  return d
}

function build(now: Date): {
  courses: Course[]
  groups: AssignmentGroup[]
  assignments: Assignment[]
  tasks: Task[]
  exams: ExamScore[]
} {
  const rand = rng(20261128)
  const q2Start = startOfWeek(subWeeks(now, 3), { weekStartsOn: 1 })
  const q1Start = subWeeks(q2Start, 10)
  const weeksIntoQ2 = 4

  const courses: Course[] = []
  const groups: AssignmentGroup[] = []
  const assignments: Assignment[] = []
  const tasks: Task[] = []
  const exams: ExamScore[] = []

  COURSES.forEach((dc, idx) => {
    const level = detectLevel(dc.name)
    for (const quarter of [1, 2]) {
      const id = `demo:${dc.key}:q${quarter}`
      const name = `${dc.name} Q${quarter} - ${dc.teacher} ${dc.slot}`
      courses.push({
        id,
        source: 'demo',
        name,
        baseName: dc.name,
        displayName: dc.name.replace(/^G10\s+/, ''),
        teacher: dc.teacher,
        year: YEAR,
        quarter,
        level,
        credits: defaultCredits(dc.name, level),
        includeInGpa: true,
        hidden: false,
        color: idx % 8,
        scorePct: null,
        slots: parseSlots(name),
        updatedAt: now.getTime()
      })

      const start = quarter === 1 ? q1Start : q2Start
      const score = (base: number, spread: number): number =>
        Math.max(55, Math.min(100, Math.round(base + (rand() - 0.5) * spread * 2)))
      const skill = dc.skill + (quarter === 2 ? (rand() - 0.4) * 3 : 0)

      GROUPS.forEach((g, gi) => {
        const gid = `${id}:g${gi}`
        groups.push({ id: gid, courseId: id, name: g.name, weight: g.weight, position: gi + 1 })
        const add = (name: string, due: Date | null, graded: boolean, s: number): void => {
          assignments.push({
            id: `${gid}:${assignments.length}`,
            courseId: id,
            groupId: gid,
            name,
            pointsPossible: 100,
            dueAt: due ? at(due, 23, 59) : null,
            score: graded ? s : null,
            submitted: graded,
            missing: false,
            late: false,
            excused: false,
            isPlaceholder: false
          })
        }
        const unit = (i: number): string => dc.units[Math.min(i, dc.units.length - 1)]
        if (quarter === 1) {
          if (g.name.startsWith('Major')) [0, 1].forEach((i) => add(`Unit ${i + 1} Test · ${unit(i)}`, addDays(start, 21 + i * 28), true, score(skill - 3, 6)))
          if (g.name.startsWith('Minor')) [0, 1, 2].forEach((i) => add(`Quiz ${i + 1} · ${unit(i)}`, addDays(start, 10 + i * 18), true, score(skill - 1, 6)))
          if (g.name === 'Classwork') for (let w = 1; w <= 8; w++) add(`CW Week ${w}`, null, true, score(skill + 2, 5))
          if (g.name === 'Homework') for (let w = 1; w <= 8; w++) add(`HW Week ${w}`, addDays(start, w * 7 - 3), true, score(skill + 1, 6))
          if (g.name === 'Attendance') add('Attendance', null, true, score(98, 2))
        } else {
          if (g.name.startsWith('Major')) {
            add(`Unit ${dc.units.length > 3 ? 3 : 2} Test · ${unit(2)}`, addDays(start, 11), true, score(skill - 4, 6))
          }
          if (g.name.startsWith('Minor')) [0, 1].forEach((i) => add(`Quiz ${i + 1} · ${unit(3)}`, addDays(start, 6 + i * 8), true, score(skill - 1, 6)))
          if (g.name === 'Classwork') for (let w = 1; w < weeksIntoQ2; w++) add(`CW Week ${w}`, null, true, score(skill + 2, 5))
          if (g.name === 'Homework') for (let w = 1; w < weeksIntoQ2; w++) add(`HW Week ${w}`, addDays(start, w * 7 - 3), true, score(skill + 1, 6))
          if (g.name === 'Attendance') add('Attendance', null, true, score(98, 2))
        }
      })
    }
    exams.push({
      id: `${YEAR}|${dc.name}|B1`,
      year: YEAR,
      baseName: dc.name,
      part: 'B1',
      pct: Math.max(60, Math.min(100, Math.round(dc.skill - 2 + (rand() - 0.5) * 8)))
    })
  })

  // Tasks — a realistic week: Canvas assignments, captured WeChat notices, personal to-dos.
  const c = (key: string): string => `demo:${key}:q2`
  const mk = (t: Partial<Task> & Pick<Task, 'title' | 'courseId' | 'dueAt' | 'type' | 'source'>): Task => ({
    id: uid(),
    done: false,
    createdAt: now.getTime() - 86400000 * 2,
    ...t
  })
  tasks.push(
    mk({ title: 'Chapter 6 Homework', courseId: c('calc'), dueAt: at(addDays(now, -2), 23, 59), type: 'homework', source: 'canvas' }),
    mk({ title: 'Chapter 7 Homework', courseId: c('calc'), dueAt: at(schoolDay(now, 1), 23, 59), type: 'homework', source: 'canvas' }),
    mk({ title: 'HorseBarn FRQ', courseId: c('csa'), dueAt: at(schoolDay(now, 1), 22, 0), type: 'homework', source: 'capture', note: 'CSA 的 HorseBarn FRQ 周一晚上 10 点前交 Canvas。' }),
    mk({ title: 'Unit 3 FRQ 第 2、3 题', courseId: c('macro'), dueAt: at(schoolDay(now, 3), 23, 59), type: 'homework', source: 'capture', note: '【宏观经济】下周三之前完成 Unit 3 FRQ 第2、3题，上传到 AP Classroom。' }),
    mk({ title: 'Unit 3 小测（第 1–4 节）', courseId: c('macro'), dueAt: at(schoolDay(now, 5), 10, 45), type: 'quiz', source: 'capture' }),
    mk({ title: 'Unit 4 Test · Perfect Competition', courseId: c('micro'), dueAt: at(schoolDay(now, 4), 9, 50), type: 'test', source: 'canvas' }),
    mk({ title: 'Synthesis Essay 初稿', courseId: c('lang'), dueAt: at(schoolDay(now, 2), 23, 59), type: 'project', source: 'manual' }),
    mk({ title: 'Lab Report · Momentum Carts', courseId: c('phys'), dueAt: at(schoolDay(now, 6), 23, 59), type: 'project', source: 'canvas' }),
    mk({ title: '《赤壁赋》背诵', courseId: c('cll'), dueAt: at(schoolDay(now, 2), 8, 0), type: 'reading', source: 'capture' }),
    mk({ title: 'AP Classroom Progress Check · Unit 4 MCQ', courseId: c('micro'), dueAt: at(schoolDay(now, 8), 23, 59), type: 'quiz', source: 'capture' }),
    mk({ title: 'Chapter 8 Homework', courseId: c('calc'), dueAt: at(schoolDay(now, 8), 23, 59), type: 'homework', source: 'canvas' }),
    mk({ title: '整理物理错题', courseId: c('phys'), dueAt: null, type: 'other', source: 'manual' }),
    mk({ title: 'Unit 2 Rhetorical Analysis', courseId: c('lang'), dueAt: at(addDays(now, -4), 23, 59), type: 'homework', source: 'canvas', done: true, doneAt: now.getTime() - 86400000 * 5 }),
    mk({ title: 'Array Algorithm Worksheet', courseId: c('csa'), dueAt: at(addDays(now, -3), 23, 59), type: 'homework', source: 'canvas', done: true, doneAt: now.getTime() - 86400000 * 4 })
  )

  return { courses, groups, assignments, tasks, exams }
}

const NOTES: { course: string; title: string; markdown: string; mindmap?: string }[] = [
  {
    course: 'micro',
    title: 'Unit 4 · 完全竞争 Perfect Competition',
    markdown: `## 市场结构 Market Structures

竞争程度从高到低：**Perfect Competition** → Monopolistic Competition → Oligopoly（寡头）→ Monopoly。后三者统称 Imperfect Competition。

## 完全竞争的四个特征

1. A large number of firms
2. Standardized products（identical products）
3. No barriers to enter or exit the industry
4. All firms are **price takers** —— 用 side-by-side graph 表示：行业图决定价格 P，厂商图中 D = MR = AR 是一条水平线

## 关键结论

- **MC = supply curve**：SR 是 AVC 以上的 MC，LR 是 ATC 以上的 MC
- 利润最大化：**produce at MC = MR**

## 短期利润的三种情况 SR Economic Profit

| 情况 | 条件 | 结果 |
| --- | --- | --- |
| ① | P < min AVC | Shutdown，亏损 = TFC |
| ② | min AVC < P < min ATC | 继续生产（亏损）：能覆盖一部分固定成本，Economic Loss = (ATC − P) · Q |
| ③ | P > min ATC | Economic profit |

## 长期 Long Run

- 若 P > ATC：有经济利润 → firms enter → 行业供给 S 右移 → P 下降
- 若 P < ATC：亏损 → firms exit → S 左移 → P 上升
- 最终 **LR economic profit = 0**，P = MC = min ATC（allocative 和 productive efficiency 同时达到）
`,
    mindmap: `# 完全竞争
## 四个特征
### 大量厂商
### 同质产品
### 无进出壁垒
### Price taker
## 短期
### P < min AVC：停产
### min AVC < P < min ATC：亏损生产
### P > min ATC：经济利润
## 长期
### 进入 / 退出
### 经济利润 = 0
### P = MC = min ATC
## 供给曲线
### SR：AVC 以上的 MC
### LR：ATC 以上的 MC`
  },
  {
    course: 'calc',
    title: '6.11 分部积分 Integration by Parts',
    markdown: `## 公式

∫ u dv = uv − ∫ v du

## 怎么选 u：LIATE

**L**og → **I**nverse trig → **A**lgebraic → **T**rig → **E**xponential，越靠前越适合当 u。

## 例题

∫ x eˣ dx：取 u = x，dv = eˣ dx → du = dx，v = eˣ

= x eˣ − ∫ eˣ dx = **x eˣ − eˣ + C**

## Tabular method

多次分部积分（如 ∫ x³ eˣ dx）时用表格法：u 一列不断求导直到 0，dv 一列不断积分，交替加减号相乘。

## 易错点

- 忘记 + C
- 定积分时 uv 也要代上下限：[uv]ₐᵇ − ∫ₐᵇ v du
`
  },
  {
    course: 'macro',
    title: 'Unit 3 · 乘数效应与财政政策',
    markdown: `## 支出乘数 Spending Multiplier

- MPC + MPS = 1
- **Spending multiplier = 1 / MPS = 1 / (1 − MPC)**
- **Tax multiplier = −MPC / MPS**（比支出乘数小 1）

例：MPC = 0.8 → 支出乘数 5，税收乘数 −4。政府支出增加 100 → AD 右移 500。

## 财政政策 Fiscal Policy

| | 扩张性 Expansionary | 紧缩性 Contractionary |
| --- | --- | --- |
| 使用时机 | Recessionary gap | Inflationary gap |
| 工具 | ↑G 或 ↓T | ↓G 或 ↑T |
| AD | 右移 | 左移 |

## 平衡预算乘数

G 和 T 同时增加相同数额 → 乘数 = 1。

## 常考陷阱

- Automatic stabilizers（失业救济、累进税）不需要国会立法
- Crowding out：政府借款 → 利率上升 → 私人投资减少
`
  },
  {
    course: 'csa',
    title: 'Unit 4 · Array 遍历与常见算法',
    markdown: `## 遍历 Traversal

\`\`\`java
for (int i = 0; i < arr.length; i++) { ... }   // 需要下标时
for (int x : arr) { ... }                        // 只读时；不能修改原数组元素
\`\`\`

## 常见算法模板

- **求最大值**：初始值设为 arr[0]，不要设为 0（数组可能全是负数）
- **求和 / 平均值**：注意 int 除法会截断，平均值要 (double) sum / arr.length
- **判断是否全部满足条件**：遇到不满足立即 return false，循环结束后 return true
- **相邻元素比较**：循环到 arr.length − 1，防止 ArrayIndexOutOfBoundsException

## FRQ 提醒

- 题目给的方法签名不要改
- 返回 ArrayList 时先 new 再 add
`
  }
]

function demoPractice(now: number): { quiz: Quiz; attempt: Attempt; mistakes: Mistake[] } {
  const questions = [
    {
      id: uid(),
      stem: 'A perfectly competitive firm is producing where P = MR = MC. Price is $8, average variable cost is $6, and average total cost is $10. In the short run, the firm should',
      choices: [
        'shut down, because price is below average total cost',
        'continue producing, because price covers average variable cost',
        'raise its price to $10 to cover average total cost',
        'increase output until price equals average total cost'
      ],
      answer: 1,
      explanation: 'P = $8 > AVC = $6，所以继续生产能覆盖全部可变成本和一部分固定成本；虽然亏损，但比停产（亏掉全部 TFC）少。完全竞争厂商是 price taker，不能自行提价。',
      topic: 'Short-run shutdown rule'
    },
    {
      id: uid(),
      stem: 'In long-run equilibrium, a perfectly competitive firm earns',
      choices: ['positive economic profit', 'zero accounting profit', 'zero economic profit', 'negative economic profit'],
      answer: 2,
      explanation: '没有进入壁垒：有经济利润就有新厂商进入，直到价格降到 min ATC，经济利润为 0（会计利润仍可为正）。',
      topic: 'Long-run equilibrium'
    },
    {
      id: uid(),
      stem: 'Which curve is the short-run supply curve of a perfectly competitive firm?',
      choices: [
        'The MC curve above the minimum of ATC',
        'The MC curve above the minimum of AVC',
        'The ATC curve above the MC curve',
        'The horizontal demand curve'
      ],
      answer: 1,
      explanation: '短期内只要 P ≥ min AVC 就会生产，产量由 P = MC 决定，所以短期供给曲线是 AVC 最低点以上的 MC。长期才是 ATC 最低点以上。',
      topic: 'Supply curve'
    },
    {
      id: uid(),
      stem: 'If firms in a perfectly competitive industry are earning economic losses, in the long run',
      choices: [
        'firms exit, market supply decreases, and price rises',
        'firms enter, market supply increases, and price falls',
        'the government sets a price floor',
        'demand increases until losses disappear'
      ],
      answer: 0,
      explanation: '亏损 → 厂商退出 → 行业供给左移 → 价格上升，直到 P = min ATC。',
      topic: 'Long-run adjustment'
    },
    {
      id: uid(),
      stem: 'A perfectly competitive firm maximizes profit at the output where',
      choices: ['P = ATC', 'MR = MC', 'TR is maximized', 'AVC is minimized'],
      answer: 1,
      explanation: '所有市场结构的利润最大化条件都是 MR = MC；完全竞争中 MR = P，所以也是 P = MC。',
      topic: 'Profit maximization'
    }
  ]
  const quiz: Quiz = {
    id: uid(),
    noteId: null,
    courseId: 'demo:micro:q2',
    title: 'Unit 4 · 完全竞争 练习',
    questions,
    createdAt: now - 86400000
  }
  const answers = [0, 1, 1, 0, 1]
  const attempt: Attempt = { id: uid(), quizId: quiz.id, answers, correct: 3, total: 5, createdAt: now - 86400000 + 600000 }
  const mistakes: Mistake[] = [
    {
      id: uid(),
      courseId: 'demo:micro:q2',
      quizId: quiz.id,
      question: questions[0],
      chosen: 0,
      topic: 'Short-run shutdown rule',
      cause: 'concept',
      analysis: '把“价格低于 ATC 就停产”当成了短期规则。短期的停产标准是 P < min AVC：只要价格能覆盖可变成本，继续生产就能摊掉一部分固定成本，亏得更少。建议重看笔记里“短期利润的三种情况”表格。',
      resolved: false,
      createdAt: now - 86400000 + 600000
    },
    {
      id: uid(),
      courseId: 'demo:micro:q2',
      quizId: quiz.id,
      question: questions[1],
      chosen: 1,
      topic: 'Long-run equilibrium',
      cause: 'misread',
      analysis: '题目问的是 economic profit，你选了 accounting profit。长期经济利润为 0，但会计利润可以为正（因为会计利润不扣机会成本）。做题时圈出 economic / accounting 关键词。',
      resolved: false,
      createdAt: now - 86400000 + 600000
    }
  ]
  return { quiz, attempt, mistakes }
}

export async function seedDemo(): Promise<void> {
  const now = new Date()
  const { courses, groups, assignments, tasks, exams } = build(now)
  const ts = now.getTime()
  const notes: Note[] = NOTES.map((n, i) => ({
    id: uid(),
    courseId: `demo:${n.course}:q2`,
    title: n.title,
    blocks: null,
    markdown: n.markdown,
    mindmap: n.mindmap,
    origin: 'demo',
    createdAt: ts - 86400000 * (i + 2),
    updatedAt: ts - 3600000 * (i * 7 + 3)
  }))
  const { quiz, attempt, mistakes } = demoPractice(ts)
  quiz.noteId = notes[0].id

  await clearData(true)
  await db.transaction('rw', db.tables, async () => {
    await db.courses.bulkPut(courses)
    await db.groups.bulkPut(groups)
    await db.assignments.bulkPut(assignments)
    await db.tasks.bulkPut(tasks)
    await db.exams.bulkPut(exams)
    await db.notes.bulkPut(notes)
    await db.quizzes.put(quiz)
    await db.attempts.put(attempt)
    await db.mistakes.bulkPut(mistakes)
    await setKV('mode', 'demo')
    await setKV('profileName', '东来')
    await setKV('currentYear', YEAR)
    await setKV('lastSync', ts)
    await setKV('onboarded', true)
  })
  await seedAdmissionsDemo()
}
