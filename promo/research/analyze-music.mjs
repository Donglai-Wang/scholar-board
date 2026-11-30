// Measures tempo (BPM) and the loudness curve of candidate tracks, using Chromium's audio decoder.
// Usage (from the ScholarBoard folder): node promo/research/analyze-music.mjs promo/music/candidates
import { _electron as electron } from 'playwright-core'
import electronPath from 'electron'
import fs from 'fs'
import os from 'os'
import path from 'path'

const dir = path.resolve(process.argv[2] ?? 'promo/music/candidates')
const meta = Object.fromEntries(JSON.parse(fs.readFileSync('promo/research/tracks.json', 'utf8')).map((t) => [t.id, t]))
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-music-'))
const app = await electron.launch({ executablePath: electronPath, args: ['.'], env: { ...process.env, SB_USER_DATA: profile } })
const page = await app.firstWindow()
await page.waitForLoadState('domcontentloaded')

const results = []
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.mp3'))) {
  const b64 = fs.readFileSync(path.join(dir, f)).toString('base64')
  const r = await page.evaluate(async (b64) => {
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
    // loudness per 0.5 s (dBFS RMS)
    const win = Math.round(sr / 2)
    const db = []
    for (let i = 0; i + win <= n; i += win) {
      let s = 0
      for (let k = i; k < i + win; k++) s += mono[k] * mono[k]
      db.push(10 * Math.log10(s / win + 1e-12))
    }
    // onset envelope: positive energy flux on ~11.6 ms hops, low frequencies emphasised by a 1-pole low-pass
    const hop = 512
    const env = []
    let lp = 0
    let prev = 0
    for (let i = 0; i + hop <= n; i += hop) {
      let e = 0
      for (let k = i; k < i + hop; k++) {
        lp += 0.15 * (mono[k] - lp)
        e += lp * lp + 0.3 * mono[k] * mono[k]
      }
      e = Math.log(1 + 1000 * e)
      env.push(Math.max(0, e - prev))
      prev = e
    }
    const mean = env.reduce((a, b) => a + b, 0) / env.length
    const x = env.map((v) => v - mean)
    const fps = sr / hop
    let best = 0
    let bestBpm = 0
    for (let bpm = 70; bpm <= 180; bpm += 0.5) {
      const lag = (60 / bpm) * fps
      const l0 = Math.floor(lag)
      const fr = lag - l0
      let s = 0
      for (let i = 0; i + l0 + 1 < x.length; i++) s += x[i] * (x[i + l0] * (1 - fr) + x[i + l0 + 1] * fr)
      // weight towards common tempos (~100–130)
      const w = Math.exp(-Math.pow(Math.log2(bpm / 115), 2) / 0.5)
      if (s * w > best) {
        best = s * w
        bestBpm = bpm
      }
    }
    return { duration: n / sr, db, bpm: bestBpm }
  }, b64)
  const id = f.replace('.mp3', '')
  const peak = [...r.db].sort((a, b) => b - a)[Math.floor(r.db.length * 0.1)]
  const intro = r.db.findIndex((v) => v > peak - 6) / 2 // seconds until within 6 dB of the loud part
  // 10-second blocks rendered as a bar graph
  const bars = '▁▂▃▄▅▆▇█'
  const blocks = []
  for (let i = 0; i < r.db.length; i += 20) {
    const seg = r.db.slice(i, i + 20)
    const avg = seg.reduce((a, b) => a + b, 0) / seg.length
    blocks.push(bars[Math.max(0, Math.min(7, Math.round((avg - (peak - 24)) / 3)))])
  }
  results.push({ id, name: meta[id]?.name, genre: meta[id]?.genre, artist: meta[id]?.artist, duration: Math.round(r.duration), bpm: r.bpm, introSec: intro, curve: blocks.join('') })
  console.log([id, meta[id]?.genre, meta[id]?.name, `${Math.round(r.duration)}s`, `${r.bpm} BPM`, `reaches full level at ${intro}s`, blocks.join('')].join(' | '))
}
fs.writeFileSync(path.join(dir, 'analysis.json'), JSON.stringify(results, null, 2))
await app.close()
fs.rmSync(profile, { recursive: true, force: true })
