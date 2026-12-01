// Robust tempo + beat phase: finds the beat period at which the track's onsets line up best
// (circular coherence), instead of trusting autocorrelation peaks.
// Usage (from ScholarBoard): node promo2/music/tempo.mjs <file.mp3> [<file.mp3> …]
import { _electron as electron } from 'playwright-core'
import electronPath from 'electron'
import fs from 'fs'
import os from 'os'
import path from 'path'

const files = process.argv.slice(2).map((p) => path.resolve(p))
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-tempo-'))
const app = await electron.launch({ executablePath: electronPath, args: ['.'], env: { ...process.env, SB_USER_DATA: profile } })
const page = await app.firstWindow()
await page.waitForLoadState('domcontentloaded')
const results = []
for (const file of files) {
  const r = await page.evaluate(async (b64) => {
    const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
    const buf = await new OfflineAudioContext(1, 44100, 44100).decodeAudioData(bin.buffer)
    const sr = buf.sampleRate
    const n = buf.length
    const x = new Float32Array(n)
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const d = buf.getChannelData(c)
      for (let i = 0; i < n; i++) x[i] += d[i] / buf.numberOfChannels
    }
    const hop = 256
    const hopS = hop / sr
    const env = []
    let acc = 0
    for (let i = 0; i < n; i++) {
      acc += x[i] * x[i]
      if ((i + 1) % hop === 0) {
        env.push(Math.log(acc + 1e-9))
        acc = 0
      }
    }
    // spectral-flux-like onset strength on log energy; subtract a running mean
    const flux = env.map((v, i) => Math.max(0, v - (env[i - 1] ?? v)))
    const win = Math.round(0.4 / hopS)
    const onset = flux.map((v, i) => {
      let s = 0, c = 0
      for (let k = Math.max(0, i - win); k < Math.min(flux.length, i + win); k++) {
        s += flux[k]
        c++
      }
      return Math.max(0, v - (s / c) * 1.2)
    })
    // peaks
    const peaks = []
    for (let i = 1; i < onset.length - 1; i++) if (onset[i] > 0 && onset[i] >= onset[i - 1] && onset[i] > onset[i + 1]) peaks.push([i * hopS, onset[i]])
    peaks.sort((a, b) => b[1] - a[1])
    const top = peaks.slice(0, 600)
    let best = { bpm: 0, score: 0, phase: 0 }
    const scores = []
    for (let bpm = 70; bpm <= 200; bpm += 0.05) {
      const P = 60 / bpm
      let re = 0, im = 0, w = 0
      for (const [t, s] of top) {
        const a = (2 * Math.PI * t) / P
        re += s * Math.cos(a)
        im += s * Math.sin(a)
        w += s
      }
      const score = Math.hypot(re, im) / w
      scores.push([bpm, score])
      if (score > best.score) best = { bpm, score, phase: ((Math.atan2(im, re) / (2 * Math.PI)) * P + P) % P }
    }
    // also report the best score near half and double of the winner
    const near = (b) => scores.filter(([x]) => Math.abs(x - b) < 1.5).reduce((m, s) => (s[1] > m[1] ? s : m), [0, 0])
    // downbeat: which of the 4 beat positions has the most low-frequency energy
    const P = 60 / best.bpm
    const aLow = 1 - Math.exp((-2 * Math.PI * 150) / sr)
    let lp = 0
    const lowE = new Float32Array(Math.ceil(n / hop))
    for (let i = 0; i < n; i++) {
      lp += aLow * (x[i] - lp)
      lowE[Math.floor(i / hop)] += lp * lp
    }
    const pos = [0, 0, 0, 0]
    for (let k = 0; ; k++) {
      const t = best.phase + k * P
      const i = Math.round(t / hopS)
      if (i >= lowE.length) break
      pos[k % 4] += lowE[i] + (lowE[i + 1] ?? 0)
    }
    const db = pos.indexOf(Math.max(...pos))
    return { bpm: +best.bpm.toFixed(2), coherence: +best.score.toFixed(3), phase: +best.phase.toFixed(3), firstDownbeat: +(best.phase + db * P).toFixed(3), half: near(best.bpm / 2).map((v) => +v.toFixed(3)), double: near(best.bpm * 2).map((v) => +v.toFixed(3)), duration: +(n / sr).toFixed(1) }
  }, fs.readFileSync(file).toString('base64'))
  results.push({ file: path.basename(file), ...r })
  console.log(path.basename(file).padEnd(10), JSON.stringify(r))
}
fs.writeFileSync(path.join(path.dirname(files[0]), 'tempo.json'), JSON.stringify(results, null, 1))
await app.close()
fs.rmSync(profile, { recursive: true, force: true })
