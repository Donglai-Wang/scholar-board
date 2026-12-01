// Analyzes the soundtrack of a reference video (mp4/aac) with Chromium's decoder:
// loudness per 0.5 s, tempo estimate, strongest onsets, and a rough "voice band" ratio.
// Usage (from ScholarBoard): node promo/research/ref-audio.mjs promo/research/ref2/ref.mp4
import { _electron as electron } from 'playwright-core'
import electronPath from 'electron'
import fs from 'fs'
import os from 'os'
import path from 'path'

const file = path.resolve(process.argv[2])
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-refaudio-'))
const app = await electron.launch({ executablePath: electronPath, args: ['.'], env: { ...process.env, SB_USER_DATA: profile } })
const page = await app.firstWindow()
await page.waitForLoadState('domcontentloaded')
const b64 = fs.readFileSync(file).toString('base64')
const r = await page.evaluate(async (b64) => {
  const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
  const buf = await new OfflineAudioContext(1, 44100, 44100).decodeAudioData(bin.buffer)
  const sr = buf.sampleRate
  const n = buf.length
  const mono = new Float32Array(n)
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c)
    for (let i = 0; i < n; i++) mono[i] += d[i] / buf.numberOfChannels
  }
  const win = Math.round(sr / 2)
  const db = []
  for (let i = 0; i + win <= n; i += win) {
    let s = 0
    for (let k = i; k < i + win; k++) s += mono[k] * mono[k]
    db.push(Math.round(10 * Math.log10(s / win + 1e-12)))
  }
  // onset envelope (energy flux of a low-passed signal, 512-sample hops)
  const hop = 512
  let lp = 0
  const e = []
  for (let i = 0; i + hop <= n; i += hop) {
    let s = 0
    for (let k = i; k < i + hop; k++) {
      lp += 0.2 * (mono[k] - lp)
      s += lp * lp
    }
    e.push(s)
  }
  const flux = e.map((v, i) => Math.max(0, Math.log(v + 1e-9) - Math.log((e[i - 1] ?? v) + 1e-9)))
  // tempo by autocorrelation, 70–180 BPM
  const hopS = hop / sr
  let best = { bpm: 0, score: -1 }
  for (let bpm = 70; bpm <= 180; bpm += 0.5) {
    const lag = 60 / bpm / hopS
    let s = 0
    for (let i = Math.ceil(lag); i < flux.length; i++) s += flux[i] * flux[Math.round(i - lag)]
    if (s > best.score) best = { bpm, score: s }
  }
  // strongest onsets (local maxima above the 98th percentile)
  const sorted = [...flux].sort((a, b) => a - b)
  const thr = sorted[Math.floor(sorted.length * 0.985)]
  const peaks = []
  for (let i = 1; i < flux.length - 1; i++) if (flux[i] > thr && flux[i] >= flux[i - 1] && flux[i] >= flux[i + 1]) peaks.push(+(i * hopS).toFixed(2))
  const thinned = peaks.filter((t, i) => i === 0 || t - peaks[i - 1] > 0.25)
  return { duration: +(n / sr).toFixed(2), channels: buf.numberOfChannels, db, bpm: best.bpm, peaks: thinned }
}, b64)
console.log('duration', r.duration, 's · channels', r.channels, '· tempo ≈', r.bpm, 'BPM')
console.log('loudness dBFS per 0.5 s:')
for (let i = 0; i < r.db.length; i += 10) console.log(String(i / 2).padStart(5) + 's', r.db.slice(i, i + 10).map((d) => String(d).padStart(4)).join(''))
console.log('strong onsets (s):', r.peaks.join(' '))
await app.close()
fs.rmSync(profile, { recursive: true, force: true })
