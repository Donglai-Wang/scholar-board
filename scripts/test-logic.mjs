// Logic tests for grading and timetable parsing. Run: node scripts/test-logic.mjs
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { breakdown, gpa, letterFor, pointsFor, requiredAverage, yearRows } from '../src/renderer/src/lib/grading.ts'
import { parseSlots, slotsToText } from '../src/renderer/src/lib/timetable.ts'

let passed = 0
const test = (name, fn) => {
  fn()
  passed++
  console.log('✓', name)
}

test('truncation: 92.9 is A-, 93 is A, 96.99 is A, 97 is A+', () => {
  assert.equal(letterFor(92.9).letter, 'A-')
  assert.equal(letterFor(93).letter, 'A')
  assert.equal(letterFor(96.99).letter, 'A')
  assert.equal(letterFor(97).letter, 'A+')
  assert.equal(letterFor(59.99).letter, 'F')
  assert.equal(letterFor(60).letter, 'D-')
})

test('points per level', () => {
  assert.equal(pointsFor(95, 'regular', true), 3.9)
  assert.equal(pointsFor(95, 'honors', true), 4.4)
  assert.equal(pointsFor(95, 'ap', true), 4.9)
  assert.equal(pointsFor(95, 'ap', false), 3.9)
  assert.equal(pointsFor(81, 'ap', true), 3.7)
})

test('sample transcript: credit-weighted unweighted GPA', () => {
  // fictional transcript: A (3.9), A+ (4.0), A- (3.7), B+ (3.3), A (3.9)
  const rows = [
    [95, 1], [98, 1], [91, 1], [88, 0.5], [95, 0.5]
  ].map(([pct, credits]) => ({ pct, credits, level: 'regular' }))
  const r = gpa(rows)
  assert.equal(r.credits, 4)
  assert.equal(r.unweighted.toFixed(2), '3.80')
})

test('weighted category breakdown renormalizes over graded groups', () => {
  const groups = [
    { id: 'maj', courseId: 'c', name: 'Major', weight: 30, position: 1 },
    { id: 'min', courseId: 'c', name: 'Minor', weight: 25, position: 2 },
    { id: 'hw', courseId: 'c', name: 'Homework', weight: 15, position: 3 }
  ]
  const a = (id, groupId, score) => ({ id, courseId: 'c', groupId, name: id, pointsPossible: 100, dueAt: null, score, submitted: true, missing: false, late: false, excused: false, isPlaceholder: false })
  const { pct, rows } = breakdown(groups, [a('1', 'maj', 80), a('2', 'hw', 100), a('3', 'min', null)])
  // only Major (30) and Homework (15) are graded: (30*80 + 15*100) / 45
  assert.equal(pct.toFixed(4), ((30 * 80 + 15 * 100) / 45).toFixed(4))
  assert.equal(rows.find((r) => r.group.id === 'min').pct, null)
  const need = requiredAverage(rows, 'maj', 90)
  assert.equal(need.toFixed(2), ((90 * 45 - 15 * 100) / 30).toFixed(2))
})

test('year grade: Q1, B1, Q2 10% each, E1 20%, percentages first', () => {
  const course = (q, id) => ({ id, baseName: 'AP X', displayName: 'AP X', year: '2026-2027', quarter: q, hidden: false, level: 'ap', credits: 1 })
  const courses = [course(1, 'q1'), course(2, 'q2')]
  const pct = { q1: 95, q2: 92 }
  const exams = [
    { id: 'a', year: '2026-2027', baseName: 'AP X', part: 'B1', pct: 88 },
    { id: 'b', year: '2026-2027', baseName: 'AP X', part: 'E1', pct: 90 }
  ]
  const [row] = yearRows(courses, exams, '2026-2027', (c) => pct[c.id])
  assert.equal(row.pct.toFixed(2), ((95 * 10 + 88 * 10 + 92 * 10 + 90 * 20) / 50).toFixed(2))
})

test('SNA period strings', () => {
  const s = (x) => parseSlots(x).map((v) => `${v.day}:${v.period}`).join(' ')
  assert.equal(s('AP Macroeconomics Q2 - Feng P4(M-W,F)'), '0:4 1:4 2:4 4:4')
  assert.equal(s('G10 Chinese Language and Literature Q2 - Tang P1(M) 7(F)'), '0:1 4:7')
  assert.equal(s('G9 English for Academic Purposes(Q4)-XY P7(M-Th) 8(Tu-F)'), '0:7 1:7 2:7 3:7 1:8 2:8 3:8 4:8')
  assert.equal(s('G9 EAP 3(Q4)-XY P3(F) 6(M)'), '4:3 0:6')
  assert.equal(s('AP Microeconomics Q2 - Feng P3(M-T,Th-F)'), '0:3 1:3 3:3 4:3')
  assert.equal(s('G9 Chinese Civics (Q1)-Gao P1(D)'), '0:1 1:1 2:1 3:1 4:1')
  assert.equal(s('AP Calculus BC Q2 - Harper'), '')
})

test('slotsToText round-trips', () => {
  for (const x of ['P4(M-W,F)', 'P1(M) P7(F)', 'P3(M-T,Th-F)', 'P1(M-F)']) assert.equal(slotsToText(parseSlots(x)), x)
})

// ---------- Admissions ----------
// admissions.ts uses extensionless relative imports (bundler style); resolve them to .ts for Node.
registerHooks({
  resolve(spec, ctx, next) {
    try {
      return next(spec, ctx)
    } catch (e) {
      if (spec.startsWith('.') && !spec.endsWith('.ts')) return next(`${spec}.ts`, ctx)
      throw e
    }
  }
})
const adm = await import('../src/renderer/src/lib/admissions.ts')

const tests = (list) => list.map(([type, total, sections = {}], i) => ({ id: String(i), type, status: 'taken', date: null, total, sections, createdAt: 0 }))

test('SAT superscore and TOEFL MyBest', () => {
  const best = adm.bestScores(
    tests([
      ['SAT', 1450, { EBRW: 700, Math: 750 }],
      ['SAT', 1480, { EBRW: 680, Math: 800 }],
      ['TOEFL', 104, { R: 27, L: 27, S: 23, W: 27 }],
      ['TOEFL', 106, { R: 29, L: 28, S: 22, W: 27 }]
    ])
  )
  assert.equal(best.SAT.total, 1480)
  assert.equal(best.SAT.combined, 1500)
  assert.equal(adm.effective(best.SAT), 1500)
  assert.equal(best.TOEFL.combined, 29 + 28 + 23 + 27)
})

test('band rule: selective, in/above/below range, no-test fallback, test-blind', () => {
  const info = (o) => ({ acceptanceRate: null, satMid50: null, actMid50: null, testPolicy: 'optional', rounds: [], ...o })
  const sat = (n) => adm.bestScores(tests([['SAT', n, {}]]))
  assert.equal(adm.bandFor(info({ acceptanceRate: 9, satMid50: [1500, 1560] }), sat(1580)).band, 'reach')
  assert.equal(adm.bandFor(info({ acceptanceRate: 44, satMid50: [1340, 1530] }), sat(1540)).band, 'likely')
  assert.equal(adm.bandFor(info({ acceptanceRate: 30, satMid50: [1340, 1530] }), sat(1540)).band, 'target')
  assert.equal(adm.bandFor(info({ acceptanceRate: 44, satMid50: [1340, 1530] }), sat(1400)).band, 'target')
  assert.equal(adm.bandFor(info({ acceptanceRate: 44, satMid50: [1340, 1530] }), sat(1300)).band, 'reach')
  const none = adm.bestScores([])
  assert.deepEqual([50, 30, 20].map((r) => adm.bandFor(info({ acceptanceRate: r }), none).band), ['likely', 'target', 'reach'])
  assert.equal(adm.bandFor(info({ acceptanceRate: 30 }), none).lowConfidence, true)
  // test-blind schools ignore the SAT and fall back to the acceptance rate
  assert.equal(adm.bandFor(info({ acceptanceRate: 25, satMid50: [1200, 1300], testPolicy: 'blind' }), sat(1550)).band, 'target')
})

test('list balance advice', () => {
  const s = (band) => ({ band, status: 'considering' })
  assert.equal(adm.balance([s('reach'), s('target'), s('likely')]).advice, 'needLikely')
  assert.equal(adm.balance([s('reach'), s('reach'), s('reach'), s('reach'), s('target'), s('likely'), s('likely')].concat([s('reach'), s('reach')])).advice, 'tooManyReach')
  assert.equal(adm.balance([s('reach'), s('reach'), s('target'), s('target'), s('target'), s('likely'), s('likely')]).advice, 'ok')
})

test('deadlines land in the right application season', () => {
  assert.equal(adm.seasonDate('11-01', 2029), '2028-11-01')
  assert.equal(adm.seasonDate('01-05', 2029), '2029-01-05')
  assert.equal(adm.seasonDate('2028-11-15', 2029), '2028-11-15')
  assert.equal(adm.seasonDate(null, 2029), null)
})

test('grade level and roadmap semesters for the class of 2029', () => {
  assert.equal(adm.gradeLevel(2029, new Date('2026-11-29')), 10)
  assert.equal(adm.gradeLevel(2029, new Date('2027-09-01')), 11)
  const s = (d) => adm.semesterOf(d, 2029)
  assert.deepEqual([s('2026-12-20'), s('2027-01-16')].map((x) => [x.term, x.grade]), [['fall', 10], ['fall', 10]])
  assert.deepEqual([s('2027-03-15').term, s('2027-03-15').grade], ['spring', 10])
  assert.deepEqual([s('2027-07-15').term, s('2027-07-15').grade], ['summer', 10])
  assert.deepEqual([s('2028-11-01').term, s('2028-11-01').grade], ['fall', 12])
  assert.ok(s('2027-05-10').key < s('2027-07-15').key && s('2027-07-15').key < s('2027-10-02').key)
})

test('cumulative GPA is credit-weighted across years', () => {
  const g = adm.cumulativeGpa([{ year: '2025-2026', weighted: 4.18, unweighted: 3.86, credits: 10 }], { year: '2026-2027', weighted: 4.4, unweighted: 3.9, credits: 9.75 })
  assert.equal(g.weighted.toFixed(3), ((4.18 * 10 + 4.4 * 9.75) / 19.75).toFixed(3))
  assert.equal(g.years.length, 2)
})

console.log(`\n${passed} tests passed`)
