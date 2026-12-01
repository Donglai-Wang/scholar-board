// Every string on screen, in one place (the font loader preloads exactly these glyphs).
export const T = {
  // 1 · opening
  ask: '帮我算一下这学期的 GPA',
  reply: '好的！请先告诉我：',
  questions: ['每门课的成绩？', '学分各是多少？', 'Honors 还是 AP？', '分项权重？', '截断还是四舍五入？', 'B1 算不算？', '期末占多少？'],
  noKnow: '它不认识你。',
  // 2 · survey
  survey: [
    { pct: '63%', pre: '的同学还在', chip: '手算 GPA', post: '' },
    { pct: '41%', pre: '漏交过只在', chip: '微信群', post: '里通知的作业' },
    { pct: '85%', pre: '觉得', chip: '', post: '太分散' }
  ],
  places: ['Canvas', 'AP Classroom', '微信群', '笔记本'],
  surveyNote: '苏州北美国际高级中学 · 27 位同学问卷',
  // 3 · reveal
  brand: 'Scholar Board',
  knows: '它认识你的课。',
  greeting: '晚上好，东来',
  // 4 · notice
  noticeFrom: 'Dr. Wu · AP Physics C',
  notice: '【AP Physics C】下周二交 Lab Report: Rotational Inertia，下周四第 8 节 Unit 5 小测，带计算器。',
  noticeKeys: ['下周二', 'Lab Report', '第 8 节', '小测'],
  noticeLine1: '老师的通知，粘贴进来',
  noticeLine2: '就是待办',
  task1: 'Lab Report: Rotational Inertia',
  task2: 'Unit 5 Rotation 小测',
  due1: '周二 23:59',
  due2: '周四 P8',
  // 5 · grades
  gradesLine1: '按你们学校的规则',
  gradesLine2: '算 GPA',
  targetLine: '想拿 A，还差多少？',
  // 6 · notes
  notesLine1: '拍一页手写笔记',
  notesLine2: '变成笔记、导图和练习题',
  wrongLine: '做错了，它告诉你错在哪',
  // 7 · agent
  agentAsk: '下周 Micro Unit 4 要考，帮我排两次复习',
  agentLooked: ['日程', '待办', '薄弱点', '笔记'],
  agentLine1: '说一句话',
  agentLine2: '它先看你的课表和薄弱点',
  confirmLine: '你点确认，它才写入',
  // 8 · admissions
  admLine1: '从今晚的作业',
  admLine2: '到三年后的大学',
  // 9 · features
  features: ['今日简报', '目标计算器', 'AI 识别通知', '拍照转笔记', '思维导图', 'AP 练习', '错因分析', 'Scholar AI', '选校分档', '升学路线图', '文书思路', '深色模式'],
  platforms: 'Windows · macOS · 数据只在你的电脑上',
  // 10 · ending
  chores: ['算 GPA', '记 DDL', '找通知', '整理笔记', '排复习', '盯申请截止'],
  study: '学习',
  end1: '杂事交给它，',
  end2: '学习留给你。',
  tagline: '懂你课程的 AI 学习副驾',
  url: 'github.com/Donglai-Wang/scholar-board'
}

// UI text inside the recreated app screens
export const UI = {
  nav: ['搜索', 'Scholar AI', '今日', '成绩', '日程', '笔记', '练习', '升学'],
  courses: ['AP Calculus BC', 'AP Computer Science A', 'AP English Language', 'AP Macroeconomics', 'AP Microeconomics', 'AP Physics C: Mechanics', 'Chinese Language and Literature'],
  stats: ['学年 GPA', '待办', '已逾期', '下一节'],
  statSubs: ['/ 3.63', '今天截止 0 项', '最早 2 天前', '周一'],
  brief: '今日简报 · AI 生成',
  briefHead: '先补交逾期的微积分作业，再准备明晚截止的 CSA。',
  tasksTitle: '待办',
  today: '今日',
  grades: ['Major Assessments', 'Minor Assessments', 'Classwork', 'Homework', 'Attendance'],
  target: '目标计算',
  needed: '需要达到',
  current: '当前平均',
  noteTitle: 'AP Micro Unit 4 – Perfect Competition',
  noteLines: ['Price taker: P = MR = AR', 'Profit max where MR = MC', 'Short run: if P < AVC → shut down', 'Long run: P = min ATC, profit = 0'],
  mind: ['完全竞争', '价格接受者', 'MR = MC', '短期：停产点', '长期：零利润'],
  quizQ: '完全竞争厂商在短期内，什么时候应该停产？',
  quizA: ['P < ATC', 'P < AVC', 'P = MR', 'MR > MC'],
  cause: '概念不清',
  aiTitle: 'Scholar AI',
  looked: '查看了',
  propose: '建议安排 2 个复习时段',
  block1: 'Micro Unit 4 复习①：shutdown rule',
  block2: 'Micro Unit 4 复习②：长期均衡 + MCQ',
  blockMeta1: 'AP Microeconomics · 周二 18:30–19:30',
  blockMeta2: 'AP Microeconomics · 周三 18:30–19:30',
  addToPlanner: '加入日程',
  no: '不用了',
  week: ['周一', '周二', '周三', '周四', '周五'],
  bands: ['冲刺', '匹配', '稳妥'],
  schools: ['Carnegie Mellon', 'UC Berkeley', 'Michigan', 'UC San Diego', 'Wisconsin', 'Purdue'],
  roadmap: ['托福冲刺 110', 'SAT 首考', 'AP 考试', '暑期科研', '文书初稿', 'ED 截止'],
  todayMark: '今天',
  aiThinking: '正在思考'
}

const flat = (v: unknown): string =>
  typeof v === 'string' ? v : Array.isArray(v) ? v.map(flat).join('') : v && typeof v === 'object' ? Object.values(v).map(flat).join('') : ''
export const ALL_TEXT = flat(T) + flat(UI) + '0123456789.%:/·—–✓×→←↑↓+-…()[]【】，。！？、；：“”Ss SB'
