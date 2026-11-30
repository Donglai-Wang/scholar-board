// Verifies every t('key') used in the renderer exists in both dictionaries (plural-aware).
import fs from 'fs'
import path from 'path'
import { pathToFileURL } from 'url'

const root = 'src/renderer/src'
const files = []
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
  const p = path.join(d, e.name)
  if (e.isDirectory()) walk(p)
  else if (/\.(tsx?|ts)$/.test(e.name) && !p.includes('i18n')) files.push(p)
})
walk(root)
const keys = new Set()
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8')
  for (const m of s.matchAll(/\bt\(\s*'([a-zA-Z0-9_.]+)'/g)) keys.add(m[1])
  for (const m of s.matchAll(/key: '([a-z]+\.[a-zA-Z0-9_.]+)'/g)) keys.add(m[1])
}
// dynamic families
const families = {
  'assistant.tool': ['get_schedule', 'list_tasks', 'get_grades', 'search_notes', 'get_weak_topics', 'propose_tasks', 'propose_study_blocks', 'get_admissions_profile', 'list_target_schools', 'propose_schools', 'propose_milestones'],
  'category': ['major', 'minor', 'classwork', 'homework', 'attendance'],
  'cause': ['concept', 'misread', 'calculation', 'memory', 'careless'],
  'grades.part': ['Q', 'B', 'E'],
  'level': ['regular', 'honors', 'ap'],
  'nav': ['today', 'grades', 'planner', 'notes', 'practice', 'admissions', 'settings', 'course'],
  'tasks.source': ['canvas', 'manual', 'capture', 'agent', 'roadmap', 'demo'],
  'quizGen': ['easy', 'medium', 'hard'],
  'settings.keySource': ['user', 'embedded', 'none'],
  'settings.mode': ['demo', 'canvas', 'manual'],
  'settings.modeHint': ['demo', 'canvas', 'manual'],
  'taskType': ['homework', 'quiz', 'test', 'project', 'reading', 'other'],
  'today.greeting': ['night', 'morning', 'noon', 'afternoon', 'evening'],
  'today.greetingName': ['night', 'morning', 'noon', 'afternoon', 'evening'],
  'errors': ['no_key', 'unauthorized', 'network', 'http', 'parse', 'aborted', 'not_configured'],
  'adm.kind': ['test', 'course', 'activity', 'competition', 'summer', 'essay', 'recommendation', 'application', 'other'],
  'adm.statusName': ['considering', 'applying', 'submitted', 'admitted', 'rejected', 'waitlisted', 'deferred'],
  'adm.policy': ['required', 'optional', 'blind'],
  'adm.level': ['school', 'regional', 'national', 'international'],
  'adm.size': ['any', 'small', 'medium', 'large'],
  'adm.setting': ['any', 'urban', 'suburban', 'rural'],
  'adm.type': ['any', 'university', 'lac'],
  'adm.apGroup': ['capstone', 'english', 'math', 'science', 'social', 'arts', 'languages'],
  'adm.essayStatus': ['idea', 'draft', 'revising', 'final'],
  'adm.term': ['fall', 'spring', 'summer'],
  'adm.bandWhy': ['selective', 'aboveRange', 'inRange', 'belowRange', 'noTestHigh', 'noTestMid', 'noTestLow', 'noData'],
  'adm.advice': ['empty', 'tooFew', 'needLikely', 'tooManyReach'],
  'adm.band': ['reach', 'target', 'likely'],
  'adm.check': ['majors', 'gpa', 'aps', 'english', 'satAct', 'activities', 'honors', 'schools', 'roadmap'],
  'assistant.propose': ['Tasks', 'Blocks', 'Schools', 'Milestones'],
  'assistant.add': ['Tasks', 'Blocks', 'Schools', 'Milestones']
}
for (const [k, vs] of Object.entries(families)) vs.forEach((v) => keys.add(k.endsWith('.propose') || k.endsWith('.add') ? `${k}${v}` : `${k}.${v}`))
for (const c of ['demo', 'blank', 'wipe']) { keys.add(`settings.confirm.${c}.title`); keys.add(`settings.confirm.${c}.body`) }

// Copies a dictionary (and the dictionaries it imports) to temp .mjs files and imports it.
const load = async (f) => {
  const tmps = []
  const copy = (file) => {
    let src = fs.readFileSync(file, 'utf8')
    src = src.replace(/import (\w+) from '\.\/([\w.-]+)'/g, (_, name, rel) => {
      const dep = copy(path.join(path.dirname(file), rel + '.ts'))
      return `import ${name} from '${pathToFileURL(path.resolve(dep)).href}'`
    })
    // .mts so Node strips TypeScript annotations (e.g. the generic merge helper)
    const tmp = path.join('scripts', `.tmp-${path.basename(file)}.mts`)
    fs.writeFileSync(tmp, src)
    tmps.push(tmp)
    return tmp
  }
  const mod = await import(pathToFileURL(path.resolve(copy(f))).href)
  tmps.forEach((t) => fs.unlinkSync(t))
  return mod.default
}
const has = (obj, key) => {
  const parts = key.split('.')
  let o = obj
  for (let i = 0; i < parts.length - 1; i++) { o = o?.[parts[i]]; if (!o) return false }
  const last = parts.at(-1)
  return typeof o[last] === 'string' || typeof o[`${last}_other`] === 'string'
}
let bad = 0
for (const [name, f] of [['zh', `${root}/i18n/zh-CN.ts`], ['en', `${root}/i18n/en.ts`]]) {
  const dict = await load(f)
  const missing = [...keys].filter((k) => !has(dict, k))
  if (missing.length) { bad++; console.log(`${name} missing ${missing.length}:`, missing.join(' ')) }
}
console.log(`${keys.size} keys checked`, bad ? 'FAIL' : 'OK')
process.exit(bad ? 1 : 0)
