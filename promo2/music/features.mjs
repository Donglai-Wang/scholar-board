// Ranks candidate tracks by how close their sound is to a reference soundtrack.
// Usage (from ScholarBoard): node promo2/music/features.mjs <reference.mp4> <pool dir>
// Writes <pool dir>/features.json and prints the top matches.
import { _electron as electron } from 'playwright-core'
import electronPath from 'electron'
import fs from 'fs'
import os from 'os'
import path from 'path'

const [refFile, poolDir] = process.argv.slice(2).map((p) => path.resolve(p))
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-feat-'))
const app = await electron.launch({ executablePath: electronPath, args: ['.'], env: { ...process.env, SB_USER_DATA: profile } })
const page = await app.firstWindow()
await page.waitForLoadState('domcontentloaded')

const analyze = (file) =>
  page.evaluate(async (b64) => {
    const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
    const buf = await new OfflineAudioContext(1, 22050, 22050).decodeAudioData(bin.buffer)
    const sr = buf.sampleRate
    const n = Math.min(buf.length, sr * 120) // first 2 minutes
    const x = new Float32Array(n)
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const d = buf.getChannelData(c)
      for (let i = 0; i < n; i++) x[i] += d[i] / buf.numberOfChannels
    }
    const onePole = (fc) => 1 - Math.exp((-2 * Math.PI * fc) / sr)
    const aLow = onePole(150)
    const aMid = onePole(2500)
    let low = 0, mid = 0, eLow = 0, eHigh = 0, eAll = 0
    const hop = 512
    const env = []
    const hopLow = []
    let acc = 0, accLow = 0
    for (let i = 0; i < n; i++) {
      low += aLow * (x[i] - low)
      mid += aMid * (x[i] - mid)
      const high = x[i] - mid
      eLow += low * low
      eHigh += high * high
      eAll += x[i] * x[i]
      acc += x[i] * x[i]
      accLow += low * low
      if ((i + 1) % hop === 0) {
        env.push(acc)
        hopLow.push(accLow)
        acc = 0
        accLow = 0
      }
    }
    const hopS = hop / sr
    const flux = env.map((v, i) => Math.max(0, Math.log(v + 1e-9) - Math.log((env[i - 1] ?? v) + 1e-9)))
    // tempo by autocorrelation (70–180 BPM), normalised peak = beat strength
    let best = { bpm: 0, score: -1 }
    let mean = 0
    for (const f of flux) mean += f
    mean /= flux.length
    let zero = 0
    for (const f of flux) zero += (f - mean) ** 2
    for (let bpm = 70; bpm <= 180; bpm += 0.5) {
      const lag = 60 / bpm / hopS
      let s = 0
      for (let i = Math.ceil(lag); i < flux.length; i++) s += (flux[i] - mean) * (flux[Math.round(i - lag)] - mean)
      if (s > best.score) best = { bpm, score: s }
    }
    // onset rate: peaks above mean + 1.5 sd, at least 80 ms apart
    let sd = Math.sqrt(zero / flux.length)
    const thr = mean + 1.5 * sd
    let onsets = 0, last = -1
    for (let i = 1; i < flux.length - 1; i++)
      if (flux[i] > thr && flux[i] >= flux[i - 1] && flux[i] >= flux[i + 1] && (i - last) * hopS > 0.08) {
        onsets++
        last = i
      }
    // loudness per second, intro length and dynamics
    const perSec = Math.round(1 / hopS)
    const db = []
    for (let i = 0; i + perSec <= env.length; i += perSec) {
      let s = 0
      for (let k = i; k < i + perSec; k++) s += env[k]
      db.push(10 * Math.log10(s / (perSec * hop) + 1e-12))
    }
    const sorted = [...db].sort((a, b) => a - b)
    const med = sorted[Math.floor(sorted.length / 2)]
    let intro = db.findIndex((d, i) => d > med - 4 && (db[i + 1] ?? d) > med - 4)
    const q = (p) => sorted[Math.floor(sorted.length * p)]
    return {
      duration: +(buf.length / sr).toFixed(1),
      bpm: best.bpm,
      beat: +(best.score / (zero + 1e-9)).toFixed(3),
      onsetRate: +(onsets / (n / sr)).toFixed(2),
      brightness: +(eHigh / eAll).toFixed(4),
      bass: +(eLow / eAll).toFixed(4),
      dynamics: +(q(0.9) - q(0.1)).toFixed(1),
      intro: Math.max(0, intro),
      loud: +med.toFixed(1)
    }
  }, fs.readFileSync(file).toString('base64'))

const ref = await analyze(refFile)
console.log('reference', JSON.stringify(ref))
const meta = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(poolDir, 'list.json'), 'utf8')).map((t) => [t.id, t]))
const rows = []
for (const f of fs.readdirSync(poolDir).filter((f) => f.endsWith('.mp3'))) {
  try {
    const r = await analyze(path.join(poolDir, f))
    const id = f.replace('.mp3', '')
    // tempo distance allows half/double time
    const tempo = Math.min(...[r.bpm, r.bpm * 2, r.bpm / 2].map((b) => Math.abs(b - ref.bpm))) / ref.bpm
    const d =
      2.0 * tempo +
      1.0 * Math.abs(Math.log((r.brightness + 1e-4) / (ref.brightness + 1e-4))) +
      0.6 * Math.abs(Math.log((r.bass + 1e-4) / (ref.bass + 1e-4))) +
      0.8 * Math.abs(Math.log((r.onsetRate + 0.1) / (ref.onsetRate + 0.1))) +
      0.3 * (r.intro > 6 ? (r.intro - 6) / 6 : 0) -
      0.5 * r.beat
    rows.push({ id, ...meta[id], ...r, distance: +d.toFixed(3) })
  } catch (e) {
    console.log('skip', f, String(e).slice(0, 80))
  }
}
rows.sort((a, b) => a.distance - b.distance)
fs.writeFileSync(path.join(poolDir, 'features.json'), JSON.stringify({ ref, rows }, null, 1))
for (const r of rows.slice(0, 15))
  console.log(
    `${r.distance.toFixed(2).padStart(5)}  ${r.id.padEnd(5)} ${String(r.bpm).padEnd(5)} beat ${r.beat}  onsets/s ${r.onsetRate}  bright ${r.brightness}  bass ${r.bass}  intro ${r.intro}s  ${r.genre} · ${r.name} / ${r.artist} (${r.dur})`
  )
await app.close()
fs.rmSync(profile, { recursive: true, force: true })
