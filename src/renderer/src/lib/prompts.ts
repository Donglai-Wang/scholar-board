import { format } from 'date-fns'
import { z } from 'zod'
import type { ChatMessage } from '@shared/types'
import type { Course, Question } from './db'
import { replyLanguage } from './ai'

// All prompts in one place so they can be tuned together.

const today = (now = new Date()): string => `${format(now, "yyyy-MM-dd (EEEE) HH:mm")} Asia/Shanghai`

const courseList = (courses: Course[]): string =>
  JSON.stringify(courses.map((c) => ({ id: c.id, name: c.displayName, teacher: c.teacher })))

// ---------- Task capture ----------

export const captureSchema = z.object({
  tasks: z.array(
    z.object({
      title: z.string().min(1),
      courseId: z.string().nullable(),
      due: z.string().nullable(),
      type: z.enum(['homework', 'quiz', 'test', 'project', 'reading', 'other']),
      confidence: z.number().min(0).max(1)
    })
  )
})

export function captureMessages(text: string, courses: Course[], now = new Date()): ChatMessage[] {
  return [
    {
      role: 'system',
      content: `You turn teacher notices (WeChat, AP Classroom, emails, the student's own words) into to-do items for a high-school student.
Now: ${today(now)}. School days are Monday–Friday.
Student's courses: ${courseList(courses)}
Rules:
- One item per distinct deliverable or assessment. Ignore greetings and reminders that need no action.
- courseId: match by subject in any language (e.g. 宏观/Macro → AP Macroeconomics, 微积分/Calc → AP Calculus BC, 语文 → Chinese Language and Literature). null if unclear.
- due: ISO 8601 with +08:00. Resolve relative dates from now ("下周三", "周五", "tomorrow"). "下周X" means the weekday in next calendar week. A class period ("第8节", "P8", "8th period") means that period's start time: P1 08:00, P2 08:55, P3 09:50, P4 10:45, P7 13:20, P8 14:15, P9 15:20, P10 16:15. For an in-class quiz/test without a period, use the start of that course's class if known, else 08:00. If no time is given for homework use 23:59. null if no date at all.
- title: short and specific, in the notice's language, without the course name.
- type: homework | quiz | test | project | reading | other.
- confidence: 0–1, lower it when the course or date is a guess.
Reply with json only: {"tasks":[{"title":string,"courseId":string|null,"due":string|null,"type":string,"confidence":number}]}`
    },
    { role: 'user', content: text }
  ]
}

// ---------- Notes ----------

export function organizeMessages(markdown: string, courseName: string | null): ChatMessage[] {
  return [
    {
      role: 'system',
      content: `You are a meticulous study-notes editor for an AP / international high-school student${courseName ? ` (course: ${courseName})` : ''}.
Rewrite the notes into clean, well-structured Markdown:
- Keep every fact, definition, formula and example. Do not invent content that is not implied by the notes.
- Fix obvious transcription errors using subject knowledge (e.g. "films" → "firms" in economics, "Price Talery" → "Price Taker").
- Use ## headings for topics, numbered/bulleted lists, and Markdown tables when comparing cases. Bold key terms.
- Keep the student's language mix (Chinese explanations with English terms is fine).
- Write math with Unicode (⇒ ≤ ≥ · ∫ √ x² Δ), never LaTeX.
- Keep every image line like ![...](...) exactly as is, in the same relative position.
- End with "## 复习要点" (or "## Key takeaways" if the notes are mostly English): 3–5 bullets drawn only from the notes.
Output only the Markdown.`
    },
    { role: 'user', content: markdown }
  ]
}

export function mindmapMessages(markdown: string, title: string): ChatMessage[] {
  return [
    {
      role: 'system',
      content: `Turn study notes into a mind map outline in Markdown.
- Line 1: "# " + a short root title (the main topic).
- Use "## " for 3–6 main branches and "### " for details (at most 5 per branch). Use "#### " only when essential. At most 30 nodes in total — merge or drop minor points.
- Each node at most ~12 words / 20 characters; keep key formulas and terms.
- Keep the notes' language mix. No paragraphs, no lists with "-", no images, no LaTeX.
Output only the outline.`
    },
    { role: 'user', content: `Title: ${title}\n\n${markdown}` }
  ]
}

// ---------- Practice ----------

export const quizSchema = z.object({
  title: z.string(),
  questions: z
    .array(
      z.object({
        stem: z.string().min(1),
        choices: z.array(z.string().min(1)).length(4),
        answer: z.number().int().min(0).max(3),
        explanation: z.string(),
        topic: z.string()
      })
    )
    .min(1)
})

export type Difficulty = 'easy' | 'medium' | 'hard'

export function quizMessages(opts: {
  source: string
  courseName: string | null
  count: number
  difficulty: Difficulty
  focus?: string
}): ChatMessage[] {
  const isAp = /^AP\b/i.test(opts.courseName ?? '')
  return [
    {
      role: 'system',
      content: `You write multiple-choice practice questions for a high-school student${opts.courseName ? ` taking ${opts.courseName}` : ''}.
- Write exactly ${opts.count} questions, difficulty: ${opts.difficulty}${isAp ? ', in the style of the AP exam (College Board MCQ)' : ''}.
- Test understanding and application, not word recall. Use realistic numbers and scenarios. Exactly one correct answer; plausible distractors based on common misconceptions.
- ${isAp ? 'Write stems and choices in English.' : 'Write stems and choices in the language of the material.'} Write "explanation" in ${replyLanguage()}: why the answer is right and why the most tempting wrong choice is wrong (2–3 sentences).
- "topic": a short concept label (2–5 words) used to group mistakes.
- "answer": index 0–3 of the correct choice. Vary its position. No "all of the above".
- Math in Unicode, never LaTeX.
${opts.focus ? `- Focus on these weak topics: ${opts.focus}.` : '- Cover the main ideas of the material evenly.'}
Reply with json only: {"title": string, "questions":[{"stem":string,"choices":[4 strings],"answer":number,"explanation":string,"topic":string}]}`
    },
    { role: 'user', content: opts.source }
  ]
}

export const mistakeSchema = z.object({
  cause: z.enum(['concept', 'misread', 'calculation', 'memory', 'careless']),
  topic: z.string(),
  analysis: z.string()
})

export function mistakeMessages(q: Question, chosen: number, courseName: string | null): ChatMessage[] {
  const letter = (i: number): string => String.fromCharCode(65 + i)
  return [
    {
      role: 'system',
      content: `You are a patient ${courseName ?? ''} tutor. Diagnose why the student picked the wrong answer.
cause is one of: concept (misunderstood the concept), misread (missed a keyword or condition in the stem), calculation (arithmetic/algebra slip), memory (forgot a fact/formula), careless.
analysis: 2–4 sentences in ${replyLanguage()}: what the student most likely thought, the correct reasoning, and one concrete tip to avoid it next time. Talk to the student as "你/you".
topic: a short concept label (2–5 words).
Reply with json only: {"cause": string, "topic": string, "analysis": string}`
    },
    {
      role: 'user',
      content: `Question: ${q.stem}
${q.choices.map((c, i) => `${letter(i)}. ${c}`).join('\n')}
Correct: ${letter(q.answer)}. Student chose: ${letter(chosen)}.
Reference explanation: ${q.explanation}`
    }
  ]
}

// ---------- Today ----------

export const briefSchema = z.object({
  headline: z.string(),
  items: z
    .array(
      z.object({
        kind: z.enum(['overdue', 'due', 'exam', 'plan', 'tip']),
        taskId: z.string().nullable(),
        courseId: z.string().nullable(),
        title: z.string(),
        when: z.string().nullable()
      })
    )
    .max(4)
})
export type Brief = z.infer<typeof briefSchema>

export function briefMessages(context: string): ChatMessage[] {
  return [
    {
      role: 'system',
      content: `You write a short daily briefing for a busy high-school student, in ${replyLanguage()}. Calm, practical, no emojis.
- "headline": one sentence (max ~25 words / 40 Chinese characters) saying what matters most today or tonight.
- "items": 2–4 concrete points, most urgent first. kind: overdue | due (due within 2 days) | exam (an upcoming test/quiz to prepare for) | plan (a suggestion for tonight) | tip.
  "title": short, e.g. "Chapter 6 Homework" or "复习 Unit 4 shutdown rule" (no course name — it is shown separately).
  "taskId"/"courseId": copy the ids from the context when the point is about that task/course, else null.
  "when": the due time in ISO 8601 copied from the context, or null.
Reply with json only: {"headline": string, "items":[{"kind": string, "taskId": string|null, "courseId": string|null, "title": string, "when": string|null}]}`
    },
    { role: 'user', content: context }
  ]
}

// ---------- Photo → notes (Zhipu glm-4.5v) ----------

export const PHOTO_PROMPT = `这是一页学生的课堂笔记照片（可能是手写，可能有阴影、红笔批注和手绘图）。请输出 Markdown：
1. 按阅读顺序完整、忠实地转写所有文字，保留中英文原文、编号和层级，不要改写、总结或补充。红笔或其他颜色写的内容用 **加粗** 标出。表格用 Markdown 表格。数学符号用 Unicode（⇒ ≤ ≥ · √ ∫ x²），不要用 LaTeX。
2. 每遇到一个手绘图（坐标图、示意图、流程图等），在它在页面中出现的位置单独输出一行 [[FIG x1,y1,x2,y2]]，表示该图在照片中的边界框，坐标按 0–1000 归一化（左上角为 0,0），框要包含坐标轴和图上的标注；并排的多个图分别输出。紧接着下一行输出以「> 图：」开头的一段描述：坐标轴、各条曲线或元素的名称、关键点，以及阴影区域或箭头代表什么。
只输出转写结果。`

export const FIG_PATTERN = /\[\[\s*(?:FIG\s*)?(\d{1,4})\s*,\s*(\d{1,4})\s*,\s*(\d{1,4})\s*,\s*(\d{1,4})\s*\]\]/g

// ---------- Assistant (agent) ----------

export function agentSystem(opts: { name: string; now?: Date; courses: Course[] }): string {
  return `You are Scholar AI, the study assistant inside Scholar Board, a desktop app for an international high-school student (AP curriculum, Suzhou North America High School).
Now: ${today(opts.now)}. Student: ${opts.name || 'the student'}. Reply in ${replyLanguage()}.
Courses this quarter: ${courseList(opts.courses)}
School day: P1 8:00–8:45, P2 8:55–9:40, P3 9:50–10:35, P4 10:45–11:30, lunch 11:30–12:25, nap 12:25–13:20, P7 13:20–14:05, P8 14:15–15:00, P9 15:20–16:05, P10 16:15–17:00; evening study 18:30–21:00. Friday ends after P8.
Grading: quarter grade = Major 30% + Minor 25% + Classwork 20% + Homework 15% + Attendance 10%. Letters use truncated percentages (A+ ≥97, A ≥93, A- ≥90, B+ ≥87, B ≥83 …). AP courses earn weighted points (A+ 5.0, A 4.9, A- 4.7 …).

How to work:
- Always look up real data with tools before answering questions about grades, deadlines, schedule or notes. Never invent numbers or deadlines.
- To add to-dos or schedule study time, call propose_tasks / propose_study_blocks. They only create a proposal the student confirms; afterwards say briefly what you proposed.
- Study blocks go into free time: free school periods from get_schedule, or evenings 18:30–21:00, or weekends. Prefer 30–60 minute blocks before the relevant test or deadline.
- College planning (US first): call get_admissions_profile and list_target_schools before advising. Never give admission percentages — talk in reach / target / likely bands with the reason. School figures that are AI estimates must be called estimates; suggest verifying on the official site. Never write essay text for the student; offer angles and questions instead. Use propose_schools / propose_milestones to add to the college list or roadmap.
- Be concise and concrete: short paragraphs or bullets, Markdown allowed, no emojis.`
}
