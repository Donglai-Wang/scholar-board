// Beat grid + per-bar energy for one track (used to cut the promo to the music).
// Usage: node promo/research/beatmap.mjs promo/music/candidates/35.mp3 120
import { _electron as electron } from 'playwright-core'
import electronPath from 'electron'
import fs from 'fs'
import os from 'os'
import path from 'path'

const file = process.argv[2]
const bpmGuess = Number(process.argv[3] ?? 120)
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-beat-'))
const app = await electron.launch({ executablePath: electronPath, args: ['.'], env: { ...process.env, SB_USER_DATA: profile } })
const page = await app.firstWindow()
await page.waitForLoadState('domcontentloaded')
const b64 = fs.readFileSync(file).toString('base64')
const r = await page.evaluate(
  async ({ b64, bpmGuess }) => {
    const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
    const ctx = new OfflineAudioContext(1, 44100, 44100)
    const buf = await ctx.decodeAudioData(bin.buffer)
    const sr = buf.sampleRate
    const n = buf.length
    const mono = new Float32Array(n)
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const d = buf.getChannelData(c)
      for (let i = 0; i < n; i++) mono[i] += d[i] / buf.numberOfChannels
    }
    const hop = 256
    const fps = sr / hop
    // onset envelope (low-passed energy flux)
    const env = []
    let lp = 0
    let prev = 0
    const lowE = []
    const highE = []
    for (let i = 0; i + hop <= n; i += hop) {
      let e = 0
      let el = 0
      let eh = 0
      for (let k = i; k < i + hop; k++) {
        lp += 0.08 * (mono[k] - lp)
        el += lp * lp
        const h = mono[k] - lp
        eh += h * h
        e += mono[k] * mono[k]
      }
      lowE.push(el / hop)
      highE.push(eh / hop)
      const le = Math.log(1 + 1000 * (el + 0.5 * e))
      env.push(Math.max(0, le - prev))
      prev = le
    }
    // refine tempo around the guess, then phase
    let best = -1
    let bpm = bpmGuess
    for (let b = bpmGuess - 3; b <= bpmGuess + 3; b += 0.01) {
      const period = (60 / b) * fps
      let s = 0
      for (let ph = 0; ph < period; ph += period / 16) {
        let t = 0
        for (let x = ph; x < env.length; x += period) t += env[Math.round(x)] ?? 0
        if (t > s) s = t
      }
      if (s > best) {
        best = s
        bpm = b
      }
    }
    const period = (60 / bpm) * fps
    let bestPh = 0
    best = -1
    for (let ph = 0; ph < period; ph += 0.25) {
      let t = 0
      for (let x = ph; x < env.length; x += period) t += env[Math.round(x)] ?? 0
      if (t > best) {
        best = t
        bestPh = ph
      }
    }
    const firstBeat = bestPh / fps
    const beatSec = 60 / bpm
    // which beat in the bar is the downbeat: strongest low-frequency onsets every 4 beats
    let down = 0
    best = -1
    for (let k = 0; k < 4; k++) {
      let t = 0
      for (let x = bestPh + k * period; x < env.length; x += 4 * period) t += lowE[Math.round(x)] ?? 0
      if (t > best) {
        best = t
        down = k
      }
    }
    const firstDownbeat = firstBeat + down * beatSec
    // per bar: loudness (dB), low/high balance
    const bars = []
    for (let t = firstDownbeat; t + 4 * beatSec <= n / sr; t += 4 * beatSec) {
      const a = Math.floor(t * fps)
      const b = Math.floor((t + 4 * beatSec) * fps)
      let s = 0
      let l = 0
      let h = 0
      for (let i = a; i < b; i++) {
        l += lowE[i]
        h += highE[i]
      }
      const sa = Math.floor(t * sr)
      const sb = Math.floor((t + 4 * beatSec) * sr)
      for (let i = sa; i < sb; i++) s += mono[i] * mono[i]
      bars.push({ t: +t.toFixed(3), db: +(10 * Math.log10(s / (sb - sa) + 1e-12)).toFixed(1), low: +(10 * Math.log10(l / (b - a) + 1e-12)).toFixed(1), high: +(10 * Math.log10(h / (b - a) + 1e-12)).toFixed(1) })
    }
    return { duration: n / sr, bpm, firstBeat, firstDownbeat, bars }
  },
  { b64, bpmGuess }
)
console.log(`duration ${r.duration.toFixed(2)}s · ${r.bpm.toFixed(2)} BPM · first beat ${r.firstBeat.toFixed(3)}s · first downbeat ${r.firstDownbeat.toFixed(3)}s`)
r.bars.forEach((b, i) => console.log(`bar ${String(i + 1).padStart(2)} @ ${b.t.toFixed(2).padStart(6)}s  ${b.db.toFixed(1).padStart(6)} dB  low ${b.low.toFixed(1).padStart(6)}  high ${b.high.toFixed(1).padStart(6)}  ${'#'.repeat(Math.max(0, Math.round((b.db + 40) / 1.5)))}`))
fs.writeFileSync(file.replace(/\.mp3$/, '.beatmap.json'), JSON.stringify(r, null, 1))
await app.close()
fs.rmSync(profile, { recursive: true, force: true })
