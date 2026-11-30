import {
  db,
  setKV,
  uid,
  type Activity,
  type AdmissionsProfile,
  type Essay,
  type Honor,
  type Milestone,
  type School,
  type SchoolInfo,
  type TestScore
} from './db'
import { bandFor, bestScores, defaultRound, PROFILE_KEY, seasonDate, syncMilestoneTasks } from './admissions'
import { COMMON_APP_PROMPTS, COMMON_APP_WORDS } from './admissionsData'

// Fictional admissions profile for the demo student. School figures are rounded public estimates,
// shown in the app as "AI estimate · verify" exactly like real AI-filled data.

const GRAD = 2029

const profile: AdmissionsProfile = {
  gradYear: GRAD,
  majors: ['Economics', 'Data Science'],
  countries: ['美国'],
  preferences: { size: 'large', setting: 'urban', type: 'university', aid: false, notes: '' },
  pastGpa: [{ year: '2025-2026', weighted: 4.18, unweighted: 3.86, credits: 10 }],
  plannedAps: [
    { subject: 'AP Statistics', year: '2027-2028' },
    { subject: 'AP Physics C: Electricity and Magnetism', year: '2027-2028' },
    { subject: 'AP Seminar', year: '2027-2028' },
    { subject: 'AP English Literature and Composition', year: '2027-2028' },
    { subject: 'AP Research', year: '2028-2029' }
  ],
  targets: { TOEFL: 110, SAT: 1520 }
}

const test = (t: Omit<TestScore, 'id' | 'createdAt'>): TestScore => ({ id: uid(), createdAt: Date.now(), ...t })

const tests: TestScore[] = [
  test({ type: 'TOEFL', status: 'taken', date: '2026-03-21', total: 101, sections: { R: 26, L: 26, S: 23, W: 26 } }),
  test({ type: 'TOEFL', status: 'taken', date: '2026-08-15', total: 104, sections: { R: 27, L: 27, S: 23, W: 27 } }),
  test({ type: 'TOEFL', status: 'taken', date: '2026-11-07', total: 108, sections: { R: 29, L: 28, S: 24, W: 27 } }),
  test({ type: 'TOEFL', status: 'planned', date: '2027-01-16', total: null, sections: {} }),
  test({ type: 'SAT', status: 'planned', date: '2027-10-02', total: null, sections: {} })
]

const act = (order: number, a: Omit<Activity, 'id' | 'order' | 'createdAt'>): Activity => ({ id: uid(), order, createdAt: Date.now(), ...a })

const activities: Activity[] = [
  act(0, {
    category: 'Research',
    role: 'Founder',
    org: 'Student Economics Research Group',
    description: 'Surveyed 300 students on bubble-tea prices near campus; ran regressions in Python; drafting a paper for a high-school journal.',
    grades: [10],
    timing: 'year',
    hoursPerWeek: 3,
    weeksPerYear: 40
  }),
  act(1, {
    category: 'Debate/Speech',
    role: 'Committee Chair',
    org: 'School Model United Nations Club',
    description: 'Chaired ECOSOC at 2 regional conferences; trained 20 new delegates in research and public speaking; wrote 3 background guides.',
    grades: [9, 10],
    timing: 'school',
    hoursPerWeek: 4,
    weeksPerYear: 30
  }),
  act(2, {
    category: 'Science/Math',
    role: 'Problem Set Lead',
    org: 'School Math Club',
    description: 'Write weekly AMC practice sets for 15 members and run Friday review sessions.',
    grades: [9, 10],
    timing: 'school',
    hoursPerWeek: 2,
    weeksPerYear: 30
  }),
  act(3, {
    category: 'Community Service (Volunteer)',
    role: 'Volunteer Teacher',
    org: 'Summer Rural Teaching Program',
    description: 'Taught English and math to 25 primary students in Guizhou for 3 weeks; designed game-based lessons.',
    grades: [9],
    timing: 'break',
    hoursPerWeek: 30,
    weeksPerYear: 3
  }),
  act(4, {
    category: 'Journalism/Publication',
    role: 'Economics Columnist',
    org: 'School Newspaper',
    description: 'Monthly column explaining the economics behind campus life, from canteen pricing to club budgets.',
    grades: [10],
    timing: 'school',
    hoursPerWeek: 2,
    weeksPerYear: 30
  }),
  act(5, {
    category: 'Debate/Speech',
    role: 'Team Member',
    org: 'World Schools Debate Team',
    description: 'Compete in regional tournaments; research economic policy motions for the team.',
    grades: [10],
    timing: 'school',
    hoursPerWeek: 3,
    weeksPerYear: 25
  }),
  act(6, {
    category: 'Music: Instrumental',
    role: 'Pianist',
    org: 'Independent / School Concerts',
    description: 'ABRSM Grade 8 piano; perform at school concerts twice a year.',
    grades: [9, 10],
    timing: 'year',
    hoursPerWeek: 5,
    weeksPerYear: 50
  })
]

const honors: Honor[] = [
  { id: uid(), order: 0, title: 'AMC 10 Distinction (top 5%)', level: 'international', grades: [9], createdAt: Date.now() },
  { id: uid(), order: 1, title: 'Best Delegate, Suzhou Regional Model UN Conference', level: 'regional', grades: [10], createdAt: Date.now() },
  { id: uid(), order: 2, title: 'Academic Honor Roll', level: 'school', grades: [9], createdAt: Date.now() }
]

type Seed = { name: string; country: string; round?: string; status?: School['status']; info: Omit<SchoolInfo, 'source' | 'asOf'> }

const SCHOOLS: Seed[] = [
  {
    name: 'Carnegie Mellon University',
    country: '美国',
    round: 'ED',
    status: 'applying',
    info: { officialName: 'Carnegie Mellon University', location: 'Pittsburgh, PA', acceptanceRate: 11, satMid50: [1510, 1560], actMid50: [34, 35], toeflMin: 102, ieltsMin: 7.5, testPolicy: 'required', rounds: [{ round: 'ED', deadline: '11-01' }, { round: 'RD', deadline: '01-03' }], essays: 'Common App essay + 3 short answers', recommendations: '1 counselor + 1 teacher', interview: 'Not offered', url: 'https://www.cmu.edu/admission' }
  },
  {
    name: 'University of California, Los Angeles',
    country: '美国',
    info: { officialName: 'University of California, Los Angeles', location: 'Los Angeles, CA', acceptanceRate: 9, satMid50: null, actMid50: null, toeflMin: 100, ieltsMin: 7, testPolicy: 'blind', rounds: [{ round: 'UC', deadline: '11-30' }], essays: '4 of 8 Personal Insight Questions (350 words each)', recommendations: 'Not required', interview: 'Not offered', url: 'https://admission.ucla.edu' }
  },
  {
    name: 'University of California, Berkeley',
    country: '美国',
    info: { officialName: 'University of California, Berkeley', location: 'Berkeley, CA', acceptanceRate: 11.5, satMid50: null, actMid50: null, toeflMin: 80, ieltsMin: 6.5, testPolicy: 'blind', rounds: [{ round: 'UC', deadline: '11-30' }], essays: '4 of 8 Personal Insight Questions (350 words each)', recommendations: 'Only if invited', interview: 'Not offered', url: 'https://admissions.berkeley.edu' }
  },
  {
    name: 'University of Michigan',
    country: '美国',
    info: { officialName: 'University of Michigan–Ann Arbor', location: 'Ann Arbor, MI', acceptanceRate: 18, satMid50: [1350, 1530], actMid50: [31, 34], toeflMin: 100, ieltsMin: 6.5, testPolicy: 'optional', rounds: [{ round: 'EA', deadline: '11-01' }, { round: 'RD', deadline: '02-01' }], essays: 'Common App essay + 2 supplements', recommendations: '1 counselor + 1 teacher', interview: 'Optional, alumni', url: 'https://admissions.umich.edu' }
  },
  {
    name: 'Boston University',
    country: '美国',
    info: { officialName: 'Boston University', location: 'Boston, MA', acceptanceRate: 11, satMid50: [1420, 1540], actMid50: [32, 35], toeflMin: 100, ieltsMin: 7, testPolicy: 'optional', rounds: [{ round: 'ED', deadline: '11-01' }, { round: 'ED2', deadline: '01-04' }, { round: 'RD', deadline: '01-04' }], essays: 'Common App essay + "Why BU"', recommendations: '1 counselor + 1 teacher', interview: 'Not offered', url: 'https://www.bu.edu/admissions' }
  },
  {
    name: 'University of California, San Diego',
    country: '美国',
    info: { officialName: 'University of California San Diego', location: 'La Jolla, CA', acceptanceRate: 25, satMid50: null, actMid50: null, toeflMin: 83, ieltsMin: 7, testPolicy: 'blind', rounds: [{ round: 'UC', deadline: '11-30' }], essays: '4 of 8 Personal Insight Questions (350 words each)', recommendations: 'Not required', interview: 'Not offered', url: 'https://admissions.ucsd.edu' }
  },
  {
    name: 'University of Illinois Urbana-Champaign',
    country: '美国',
    info: { officialName: 'University of Illinois Urbana-Champaign', location: 'Champaign, IL', acceptanceRate: 44, satMid50: [1340, 1530], actMid50: [30, 34], toeflMin: 80, ieltsMin: 6.5, testPolicy: 'optional', rounds: [{ round: 'EA', deadline: '11-01' }, { round: 'RD', deadline: '01-05' }], essays: 'Common App essay + 1–2 major-specific essays', recommendations: 'Optional', interview: 'Not offered', url: 'https://admissions.illinois.edu' }
  },
  {
    name: 'University of Wisconsin–Madison',
    country: '美国',
    info: { officialName: 'University of Wisconsin–Madison', location: 'Madison, WI', acceptanceRate: 43, satMid50: [1370, 1510], actMid50: [27, 32], toeflMin: 95, ieltsMin: 7, testPolicy: 'optional', rounds: [{ round: 'EA', deadline: '11-01' }, { round: 'RD', deadline: '01-15' }], essays: 'Common App essay + "Why UW" supplement', recommendations: '1 counselor (teacher optional)', interview: 'Not offered', url: 'https://admissions.wisc.edu' }
  },
  {
    name: 'Purdue University',
    country: '美国',
    info: { officialName: 'Purdue University', location: 'West Lafayette, IN', acceptanceRate: 50, satMid50: [1220, 1450], actMid50: [27, 33], toeflMin: 88, ieltsMin: 6.5, testPolicy: 'required', rounds: [{ round: 'EA', deadline: '11-01' }, { round: 'RD', deadline: '01-15' }], essays: 'Common App essay + 2 short supplements', recommendations: 'Optional', interview: 'Not offered', url: 'https://www.admissions.purdue.edu' }
  },
  {
    name: 'The Ohio State University',
    country: '美国',
    info: { officialName: 'The Ohio State University', location: 'Columbus, OH', acceptanceRate: 51, satMid50: [1260, 1430], actMid50: [26, 32], toeflMin: 79, ieltsMin: 6.5, testPolicy: 'optional', rounds: [{ round: 'EA', deadline: '11-01' }, { round: 'RD', deadline: '02-01' }], essays: 'Common App essay', recommendations: 'Optional', interview: 'Not offered', url: 'https://undergrad.osu.edu' }
  }
]

const M: [string, string, Milestone['kind'], string, string | null][] = [
  ['2026-12-20', '确定研究小组的课题与数据来源', 'activity', '把奶茶定价调研收尾，确定论文的研究问题和需要补充的数据，为暑期投稿做准备。', null],
  ['2027-01-09', '托福三刷冲刺', 'test', '口语是短板（24），每天 2 篇独立口语录音复盘，目标总分 110+。', null],
  ['2027-01-16', '托福第三次考试', 'test', '目标 110，口语 25+。达标后托福可以结束，把时间留给 SAT。', null],
  ['2027-03-15', '确定 G11 AP 选课', 'course', '经济/数据科学方向建议：AP 统计、物理 C 电磁、Seminar、英语文学。与升学老师确认课程负担。', null],
  ['2027-03-31', '提交暑期项目申请', 'summer', '优先选择经济学或数据科学的研究型夏校，提前准备推荐信和申请短文。', null],
  ['2027-05-10', 'AP 考试周', 'test', '微积分 BC、计算机 A、物理 C 力学、微观、宏观、英语语言。四月开始按薄弱点做真题。', null],
  ['2027-06-30', '研究论文定稿并投稿', 'activity', '把研究小组论文投给高中生学术期刊，这是活动列表中与经济专业最相关的一条。', null],
  ['2027-07-15', '暑期研究项目 / 夏校', 'summer', '在项目中争取一个能写进活动列表和文书的具体成果（报告、展示或代码仓库）。', null],
  ['2027-10-02', 'SAT 首考', 'test', '目标 1520+。八月开始系统备考，九月每周一套完整模考。', null],
  ['2027-12-04', 'SAT 二考（如需要）', 'test', '若首考低于 1500 则二考，重点补弱项。', null],
  ['2028-03-15', '确定 G12 选课', 'course', 'AP Research 延续研究课题；保持课程难度，不要在毕业年降级。', null],
  ['2028-06-30', 'Common App 主文书初稿', 'essay', '从活动和研究经历中挖掘素材，暑假完成初稿并修改 3 轮以上。', null],
  ['2028-08-01', 'Common App 开放，填写活动与荣誉', 'application', '把 Scholar Board 中的活动和荣誉逐条誊写，描述控制在 150 字符内。', null],
  ['2028-09-15', '请推荐信', 'recommendation', '向两位任课老师（数学、经济）和升学老师发出请求，附上 brag sheet。', null],
  ['2028-11-01', 'CMU ED 截止', 'application', 'ED 有约束力，提交前与家长、升学老师确认。', 'Carnegie Mellon University'],
  ['2028-11-30', 'UC 系统申请截止', 'application', 'UCLA、UC Berkeley、UC San Diego 一次提交，4 篇 PIQ 需提前一个月完成。', 'University of California, Los Angeles'],
  ['2029-01-15', '其余学校 RD 截止', 'application', '密歇根（EA 已提交则跳过）、BU、UIUC、威斯康星、普渡、俄亥俄州立。', null]
]

export async function seedAdmissionsDemo(): Promise<void> {
  const best = bestScores(tests)
  const now = Date.now()
  const schools: School[] = SCHOOLS.map((s) => {
    const info: SchoolInfo = {
      ...s.info,
      rounds: s.info.rounds.map((r) => ({ ...r, deadline: seasonDate(r.deadline, GRAD) })),
      source: 'ai',
      asOf: '2024'
    }
    const pick = s.round ? info.rounds.find((r) => r.round === s.round)! : defaultRound(info)
    return {
      id: uid(),
      name: s.name,
      country: s.country,
      band: bandFor(info, best)?.band ?? null,
      bandSource: 'rule',
      round: pick.round,
      deadline: pick.deadline,
      status: s.status ?? 'considering',
      info,
      notes: '',
      createdAt: now,
      updatedAt: now
    }
  })
  const idOf = (name: string | null): string | null => (name ? schools.find((s) => s.name === name)?.id ?? null : null)
  const milestones: Milestone[] = M.map(([date, title, kind, detail, school]) => ({
    id: uid(),
    title,
    date,
    kind,
    detail,
    schoolId: idOf(school),
    done: false,
    inPlanner: true,
    source: 'demo',
    createdAt: now
  }))
  const essays: Essay[] = [
    {
      id: uid(),
      schoolId: null,
      title: 'Common App 主文书',
      prompt: COMMON_APP_PROMPTS[5],
      wordLimit: COMMON_APP_WORDS,
      draft: '',
      status: 'idea',
      ideas: JSON.stringify({
        angles: [
          { title: '从一杯奶茶看到的经济学', experience: '经济学研究小组的奶茶定价调研', shows: '好奇心、动手能力，把抽象知识落到生活里' },
          { title: '把规则讲给别人听', experience: '模联培训新代表、报纸经济专栏', shows: '“解释”如何改变你理解经济的方式；沟通与带动他人' },
          { title: '贵州的三周课', experience: '暑期乡村支教', shows: '同理心，以及你对机会与资源分配的关注从何而来' }
        ],
        questions: [
          '你第一次觉得“这个价格不对劲”是什么时候？当时具体在想什么？',
          '数据结果和你的预期不一致时，你做了什么？',
          '你给新代表讲过的哪个概念，是讲完之后自己才真正懂的？',
          '支教时有没有一个学生的问题，你到现在还记得？',
          '这些经历里，哪一刻让你改变了原来的想法？'
        ],
        structure: ['具体场景开头', '你的疑问', '尝试理解它的过程（包括失败）', '认识上的转变', '这件事如何延续到现在和未来'],
        avoid: ['罗列成就', '把文书写成活动简历', '结尾空泛地说“我热爱经济学”']
      }),
      ideasChecked: [0],
      createdAt: now,
      updatedAt: now
    },
    {
      id: uid(),
      schoolId: idOf('Carnegie Mellon University'),
      title: 'CMU 短问答',
      prompt: 'Short answer questions on the Carnegie Mellon member page of the Common App (about 300 words each).',
      wordLimit: 300,
      draft: '',
      status: 'idea',
      createdAt: now,
      updatedAt: now
    }
  ]

  await db.transaction('rw', [db.tests, db.activities, db.honors, db.schools, db.milestones, db.essays, db.kv], async () => {
    await db.tests.bulkPut(tests.map((t) => ({ ...t, id: uid() })))
    await db.activities.bulkPut(activities.map((a) => ({ ...a, id: uid() })))
    await db.honors.bulkPut(honors.map((h) => ({ ...h, id: uid() })))
    await db.schools.bulkPut(schools)
    await db.milestones.bulkPut(milestones)
    await db.essays.bulkPut(essays)
    await setKV(PROFILE_KEY, profile)
  })
  await syncMilestoneTasks()
}
