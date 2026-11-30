// Every string the video shows (captions + generated phone/browser UI). Fonts preload exactly these glyphs.

export const T = {
  openTime: '周日 23:47',
  lockTime: '23:47',
  lockDate: '11月29日 星期日',
  notifs: [
    { app: '班级群', group: 'AP Physics C 课程群', body: 'Dr. Wu：下周二交 Lab Report: Rotational Inertia，Canvas 提交' },
    { app: '班级群', group: 'AP Micro 学习群', body: 'Mr. Feng：周四第 8 节 Unit 4 小测，记得带计算器' },
    { app: '班级群', group: 'G10 年级群', body: '班主任：明早 8:00 前交周末作业，别忘了' }
  ],
  notifCaption: '群里又来了 3 条作业通知',
  stress1: '作业在三个地方',
  stress2: '成绩还要自己算',
  stress3: '每个周日，都是这样。',
  tabs: ['Dashboard · Canvas', 'AP Classroom', '微信', 'Unit 4 Review', 'Lab Report.docx', 'AP Calculus BC · Ch 7', 'Khan Academy', 'GPA 计算器', 'Common App', 'Quizlet', 'Assignments · Canvas', 'AP Classroom · Progress'],
  brand: 'Scholar Board',
  tagline: '国际生的 AI 学习副驾',
  today1: '打开它',
  today2: '今天该做什么，一眼看清',
  chatGroup: 'AP Physics C 课程群',
  chatSender: 'Dr. Wu',
  chatMsg: '【AP Physics C】同学们，下周二交 Lab Report: Rotational Inertia（Canvas 提交）。下周四第 8 节 Unit 5 小测，带计算器。',
  chatEarlier: ['收到', '老师 Lab 要几页？', '3–5 页，附数据表'],
  chatMenu: ['复制', '转发', '收藏', '多选', '引用', '删除'],
  copied: '已复制',
  capture1: '老师的通知，粘贴进来',
  capture2: '自动变成带截止时间的待办',
  grades1: '按学校规则，自动算 GPA',
  grades2: '想拿 A？期末要考多少，它帮你算',
  notes1: '手写笔记，拍一张',
  notes2: '变成笔记、思维导图和练习题',
  cameraMode: '照片',
  mistakes1: '做错的题',
  mistakes2: 'AI 告诉你错在哪',
  agent1: '说一句话，它帮你排好复习',
  agent2: '你点确认，才会写入',
  agentPrompt: '下周的 Micro Unit 4 考试我想好好准备，帮我在考试前安排两个复习时段',
  adm1: '从今天的作业',
  adm2: '到三年后的大学',
  montage1: '一个懂你课程的',
  montage2: 'AI 学习副驾',
  platforms: 'Windows · macOS',
  sleep: '这个周日，可以早点睡了。',
  endLine1: 'Windows / macOS · 免费下载',
  endLine2: '求乐 · 苏州北美国际高级中学 第一届 AI 智能体设计大赛',
  endLine3: '觉得有用，点个赞',
  montageLabels: ['今日', '成绩', '日程', '笔记', '深色模式', '思维导图', '选校', '升学'],
  admHead: '升学规划，一样清楚',
  admSub: '选校分档 · 申请路线图',
  coverHook: '国际生终于不用手算 GPA 了',
  coverHook2: '周日 23:47，作业还剩几项？',
  coverFeatures: ['GPA 自动算', '微信通知变待办', '拍照变笔记', 'AI 排复习', '升学规划'],
  coverBy: '求乐 · SNA AI 智能体大赛作品'
}

// Handwritten notebook page (English, as AP students write it).
export const NOTEBOOK = {
  title: 'AP Micro · Unit 4 — Perfect Competition',
  lines: [
    '1. Price taker: P = MR = AR  (horizontal demand)',
    '2. Profit max where MR = MC',
    '3. Short run:  P < AVC  →  shut down',
    '        AVC < P < ATC  →  produce, but at a loss',
    '        P > ATC  →  economic profit',
    '4. Long run: firms enter / exit until',
    '        P = min ATC,  economic profit = 0'
  ],
  aside: 'Quiz Thu!',
  labels: ['P', 'Q', 'MC', 'ATC', 'AVC', 'P = MR', 'Q*']
}

const collect = (v: unknown): string => (typeof v === 'string' ? v : Array.isArray(v) ? v.map(collect).join('') : v && typeof v === 'object' ? Object.values(v).map(collect).join('') : '')
export const ALL_TEXT = Array.from(new Set(collect([T, NOTEBOOK]) + '0123456789:.·，。？！、ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz')).join('')
