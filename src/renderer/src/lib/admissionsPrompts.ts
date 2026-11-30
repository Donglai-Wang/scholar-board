import { format } from 'date-fns'
import { z } from 'zod'
import type { ChatMessage } from '@shared/types'
import { replyLanguage } from './ai'
import type { School } from './db'

// Prompts for college admissions planning. Hard rules shared by all of them:
// numbers come from the input or are explicitly estimates, no admission percentages, no ghost-written essays.

const today = (now = new Date()): string => format(now, 'yyyy-MM-dd (EEEE)')

const RULES = `Never give an admission probability or percentage chance. Never invent figures: if you are not reasonably sure, use null. Do not write essay text the student could submit.`

// ---------- School info ----------

const pair = z.tuple([z.number(), z.number()]).nullable()

export const schoolInfoSchema = z.object({
  officialName: z.string().nullable(),
  country: z.string().nullable(),
  location: z.string().nullable(),
  acceptanceRate: z.number().min(0).max(100).nullable(),
  satMid50: pair,
  actMid50: pair,
  toeflMin: z.number().nullable(),
  ieltsMin: z.number().nullable(),
  testPolicy: z.enum(['required', 'optional', 'blind']).nullable(),
  rounds: z.array(z.object({ round: z.string(), deadline: z.string().nullable() })),
  essays: z.string().nullable(),
  recommendations: z.string().nullable(),
  interview: z.string().nullable(),
  url: z.string().nullable(),
  asOf: z.string().nullable()
})
export type SchoolInfoAI = z.infer<typeof schoolInfoSchema>

const INFO_SHAPE = `{"officialName":string|null,"country":string|null,"location":"City, State"|null,"acceptanceRate":number|null (percent, e.g. 11.5),"satMid50":[low,high]|null,"actMid50":[low,high]|null,"toeflMin":number|null,"ieltsMin":number|null,"testPolicy":"required"|"optional"|"blind"|null,"rounds":[{"round":"ED"|"ED2"|"EA"|"REA"|"RD"|"UC"|...,"deadline":"MM-DD"|null}],"essays":string|null (short: personal statement + number/topics of supplements),"recommendations":string|null (e.g. "1 counselor + 2 teachers"),"interview":string|null,"url":string|null (official admissions page),"asOf":string|null (calendar year of the most recent data you used, e.g. "2024"; never a future year)}`

export function schoolInfoMessages(name: string, entryYear: number): ChatMessage[] {
  return [
    {
      role: 'system',
      content: `You provide admissions facts about a university for an international (non-US-citizen) first-year applicant entering in fall ${entryYear}.
Use the most recent figures you know (Common Data Set, official admissions pages). ${RULES}
- acceptanceRate: overall first-year rate. satMid50 / actMid50: middle 50% of enrolled first-years.
- toeflMin / ieltsMin: minimum or recommended score for international applicants, if published.
- rounds: application plans with typical deadlines as MM-DD (e.g. ED 11-01, RD 01-05). UC campuses: one round "UC" with 11-30.
- If the school is not a US university, still fill what applies.
Reply with json only: ${INFO_SHAPE}`
    },
    { role: 'user', content: name }
  ]
}

export function extractInfoMessages(name: string, text: string): ChatMessage[] {
  return [
    {
      role: 'system',
      content: `Extract admissions facts for ${name} from the official page text the student pasted. Use ONLY what the text states; everything else null. Deadlines as MM-DD, or YYYY-MM-DD if a year is given. asOf: the cycle year the page refers to, if stated.
Reply with json only: ${INFO_SHAPE}`
    },
    { role: 'user', content: text.slice(0, 20000) }
  ]
}

// ---------- Recommendations ----------

export const recommendSchema = z.object({
  schools: z.array(
    z.object({
      name: z.string(),
      country: z.string(),
      band: z.enum(['reach', 'target', 'likely']),
      reason: z.string(),
      gap: z.string()
    })
  )
})

export function recommendMessages(summary: string, existing: string[], count = 12): ChatMessage[] {
  return [
    {
      role: 'system',
      content: `You are a careful college counselor for international students applying to US universities (other countries only if the student's target countries include them).
Suggest ${count} universities that fit the student's academics, intended majors and preferences, balanced roughly 4 reach / 5 target / 3 likely. Schools admitting under 15% are always "reach".
For each: "reason" (one sentence: why it fits — program strength, size, location, etc.) and "gap" (one sentence: the main thing to strengthen for this school), both in ${replyLanguage()}. Use official English names.
Do not repeat these schools already on the list: ${existing.join(', ') || 'none'}. ${RULES}
Reply with json only: {"schools":[{"name":string,"country":string,"band":"reach"|"target"|"likely","reason":string,"gap":string}]}`
    },
    { role: 'user', content: summary }
  ]
}

// ---------- Gap analysis ----------

export const gapSchema = z.object({
  strengths: z.array(z.string()).min(1).max(4),
  gaps: z.array(z.string()).min(1).max(5),
  next: z.array(z.string()).min(1).max(4)
})
export type Gap = z.infer<typeof gapSchema>

export function gapMessages(summary: string, school: School): ChatMessage[] {
  const i = school.info
  return [
    {
      role: 'system',
      content: `You compare an applicant's profile with one university and write a short, honest gap analysis in ${replyLanguage()}.
- "strengths": 2–3 short points (max ~20 words / 35 Chinese characters each).
- "gaps": 2–4 concrete points, e.g. "SAT not taken yet; enrolled students' middle 50% is 1500–1560".
- "next": 2–3 actionable steps with timing relative to now (${today()}).
Short phrases, no Markdown. Base every number on the data given. ${RULES}
Reply with json only: {"strengths": string[], "gaps": string[], "next": string[]}`
    },
    {
      role: 'user',
      content: `Student:\n${summary}\n\nSchool: ${school.name} (${school.country})\nCurrent band: ${school.band ?? 'unknown'}\nData (${i?.source === 'verified' ? 'verified from official page' : 'AI estimate'}): ${JSON.stringify(i ?? {})}`
    }
  ]
}

// ---------- Roadmap ----------

export const roadmapSchema = z.object({
  milestones: z.array(
    z.object({
      title: z.string(),
      date: z.string(),
      kind: z.enum(['test', 'course', 'activity', 'competition', 'summer', 'essay', 'recommendation', 'application', 'other']),
      detail: z.string(),
      school: z.string().nullable()
    })
  )
})

export function roadmapMessages(opts: { summary: string; schools: School[]; done: string[]; gradYear: number; now?: Date }): ChatMessage[] {
  const apply = opts.gradYear - 1
  return [
    {
      role: 'system',
      content: `You build a concrete college-admissions roadmap for a student, from today (${today(opts.now)}) until the last application deadline (around January ${opts.gradYear}). Reply in ${replyLanguage()}.
Calendar facts to respect:
- School year: Q1 Sep–Oct, Q2 Nov–Jan, Q3 Feb–Mar, Q4 Apr–Jun; summer break Jul–Aug.
- AP exams: first two weeks of May. AP course selection for next year: around March.
- SAT international test dates are usually in Mar, May, Jun, Aug, Oct, Nov, Dec (tell the student to confirm on College Board). TOEFL/IELTS: any month.
- Common App opens Aug 1, ${apply}. Typical deadlines: ED/EA Nov 1 or Nov 15 ${apply}, UC Nov 30 ${apply}, ED2/RD early January ${opts.gradYear}.
- Ask for recommendation letters about 2 months before the first deadline; start the personal statement the summer before senior year.
Write 14–20 milestones (never more than 20) covering: test plan, course/AP choices, activities and summer programs, competitions, essays, recommendations and each school's deadline. Tie milestones to the student's real gaps and target schools.
Each milestone: "title" (short), "date" (YYYY-MM-DD, in the future), "kind", "detail" (1–2 sentences: what exactly and why), "school" (exact school name from the list, or null).
Already completed (do not repeat): ${opts.done.join('; ') || 'none'}. ${RULES}
Reply with json only: {"milestones":[{"title":string,"date":string,"kind":"test"|"course"|"activity"|"competition"|"summer"|"essay"|"recommendation"|"application"|"other","detail":string,"school":string|null}]}`
    },
    {
      role: 'user',
      content: `${opts.summary}\n\nSchool list:\n${opts.schools.map((s) => `- ${s.name} (${s.band ?? '?'}; ${s.round ?? 'round TBD'} ${s.deadline ?? ''})`).join('\n') || 'none yet'}`
    }
  ]
}

// ---------- Activities, diagnosis, AP advice ----------

export const activityReviewSchema = z.object({
  overall: z.array(z.string()).min(1).max(4),
  items: z.array(
    z.object({
      index: z.number().int(),
      depth: z.number().int().min(1).max(3),
      leadership: z.number().int().min(1).max(3),
      impact: z.number().int().min(1).max(3),
      tip: z.string()
    })
  )
})
export type ActivityReview = z.infer<typeof activityReviewSchema>

export function activityReviewMessages(summary: string): ChatMessage[] {
  return [
    {
      role: 'system',
      content: `You review a student's activity list the way a US admissions reader would, in ${replyLanguage()}.
- "items": one entry per activity, "index" = its number in the list (1-based). Rate "depth" (commitment, hours, years), "leadership" and "impact" from 1 (weak) to 3 (strong). "tip": ONE concrete suggestion (max ~30 words / 50 Chinese characters) — how to deepen it, or what kind of detail would make the 150-character description more specific. Do not rewrite the description.
- "overall": 2–3 short points — the strongest thread connected to the intended major, the missing type of activity, which one or two to prioritise.
Be honest and specific; no Markdown. ${RULES}
Reply with json only: {"overall": string[], "items":[{"index": number, "depth": 1|2|3, "leadership": 1|2|3, "impact": 1|2|3, "tip": string}]}`
    },
    { role: 'user', content: summary }
  ]
}

export const diagnosisSchema = z.object({
  headline: z.string(),
  actions: z.array(z.string()).min(1).max(3)
})
export type Diagnosis = z.infer<typeof diagnosisSchema>

export function diagnosisMessages(summary: string, schoolsLine: string): ChatMessage[] {
  return [
    {
      role: 'system',
      content: `In ${replyLanguage()}, diagnose this applicant.
- "headline": one sentence (max ~25 words / 45 Chinese characters): where the profile stands relative to the school list.
- "actions": the 2–3 most important next moves, each a short imperative phrase (max ~8 words / 14 Chinese characters), e.g. "10 月首考 SAT", "补一段研究经历".
No Markdown. ${RULES}
Reply with json only: {"headline": string, "actions": string[]}`
    },
    { role: 'user', content: `${summary}\n\nSchool list: ${schoolsLine || 'none yet'}` }
  ]
}

export function apAdviceMessages(summary: string, catalog: string[], grades: string): ChatMessage[] {
  return [
    {
      role: 'system',
      content: `Suggest which AP courses the student should take next school year, in ${replyLanguage()}, Markdown.
Only choose from this school's AP list: ${catalog.join('; ')}.
Consider intended majors, current grades by subject, courses already taken, workload (usually 3–5 APs per year) and what selective US universities expect (rigor in the intended field, a math path through Calculus).
Format: a short recommended set (bullets: course — one-line reason), then 1–2 alternatives, then one caution about workload if relevant. ${RULES}`
    },
    { role: 'user', content: `${summary}\n\nCurrent course grades:\n${grades}` }
  ]
}

// ---------- Essays (coaching only) ----------

export const essayIdeasSchema = z.object({
  angles: z.array(z.object({ title: z.string(), experience: z.string(), shows: z.string() })).min(1).max(4),
  questions: z.array(z.string()).min(3).max(8),
  structure: z.array(z.string()).min(3).max(6),
  avoid: z.array(z.string()).max(4)
})
export type EssayIdeas = z.infer<typeof essayIdeasSchema>

export function essayIdeasMessages(prompt: string, summary: string, school: string | null): ChatMessage[] {
  return [
    {
      role: 'system',
      content: `You are an essay coach. You help the student find their OWN story — you never write the essay or any sentences meant to go into it. Reply in ${replyLanguage()}.
- "angles": 3 possible angles. "title": the core idea in a short phrase; "experience": which of the student's real experiences (from the profile) could anchor it; "shows": what it would reveal about them.
- "questions": 5–7 specific questions that pull out concrete moments, feelings and changes.
- "structure": 4–5 stages of a structure to try (labels only, no example sentences).
- "avoid": 2–3 common pitfalls for this kind of prompt.
Short phrases, no Markdown.
Reply with json only: {"angles":[{"title": string, "experience": string, "shows": string}], "questions": string[], "structure": string[], "avoid": string[]}`
    },
    { role: 'user', content: `Prompt${school ? ` (${school})` : ''}: ${prompt}\n\nStudent profile:\n${summary}` }
  ]
}

export function essayFeedbackMessages(prompt: string, draft: string, wordLimit: number | null): ChatMessage[] {
  const words = draft.trim().split(/\s+/).filter(Boolean).length
  return [
    {
      role: 'system',
      content: `You give feedback on a student's college essay draft, in ${replyLanguage()}, Markdown. Do not rewrite the essay and do not supply replacement sentences — point to places and explain what to change.
Cover: **Answers the prompt?**, **Specificity** (where it is vague, where a concrete moment would help), **Voice** (does it sound like a teenager, not a brochure), **Structure** (opening, turn, ending), **Length** (${words} words${wordLimit ? ` of ${wordLimit}` : ''}). End with the 3 highest-impact revisions.`
    },
    { role: 'user', content: `Prompt: ${prompt}\n\nDraft:\n${draft}` }
  ]
}
