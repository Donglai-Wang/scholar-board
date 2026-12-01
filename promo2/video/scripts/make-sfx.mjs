// Synthesizes the film's sound effects as WAV files (fully original, no samples):
// node scripts/make-sfx.mjs  → public/sfx/*.wav
import fs from 'fs'
import path from 'path'

const SR = 44100
const out = path.resolve('public/sfx')
fs.mkdirSync(out, { recursive: true })

let seed = 7
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 4294967296 * 2 - 1
}

function wav(name, data) {
  const n = data.length
  const buf = Buffer.alloc(44 + n * 2)
  buf.write('RIFF', 0)
  buf.writeUInt32LE(36 + n * 2, 4)
  buf.write('WAVE', 8)
  buf.write('fmt ', 12)
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20)
  buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(SR, 24)
  buf.writeUInt32LE(SR * 2, 28)
  buf.writeUInt16LE(2, 32)
  buf.writeUInt16LE(16, 34)
  buf.write('data', 36)
  buf.writeUInt32LE(n * 2, 40)
  let peak = 0
  for (const v of data) peak = Math.max(peak, Math.abs(v))
  const g = peak > 0 ? 0.89 / peak : 1
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, data[i] * g)) * 32767), 44 + i * 2)
  fs.writeFileSync(path.join(out, `${name}.wav`), buf)
  console.log(name, `${((n / SR) * 1000).toFixed(0)} ms`)
}

const len = (s) => Math.round(s * SR)
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d))
// simple biquad band-pass
function bandpass(x, f, q) {
  const w = (2 * Math.PI * f) / SR
  const al = Math.sin(w) / (2 * q)
  const b0 = al, b2 = -al, a0 = 1 + al, a1 = -2 * Math.cos(w), a2 = 1 - al
  const y = new Float32Array(x.length)
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < x.length; i++) {
    const v = (b0 * x[i] + b2 * x2 - a1 * y1 - a2 * y2) / a0
    x2 = x1
    x1 = x[i]
    y2 = y1
    y1 = v
    y[i] = v
  }
  return y
}
const lowpass = (x, f) => {
  const a = 1 - Math.exp((-2 * Math.PI * f) / SR)
  let s = 0
  return x.map((v) => (s += a * (v - s)))
}

// keyboard taps (three variants)
for (const [k, f] of [[1, 2600], [2, 3100], [3, 2200]]) {
  const n = len(0.05)
  const x = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const t = i / SR
    x[i] = rnd() * env(t, 0.0005, 0.006) + 0.35 * Math.sin(2 * Math.PI * 180 * t) * env(t, 0.001, 0.01)
  }
  wav(`type${k}`, bandpass(x, f, 1.4).map((v, i) => v + 0.3 * x[i] * env(i / SR, 0.0005, 0.004)))
}
// soft tick (caret / beat)
{
  const n = len(0.06)
  const x = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const t = i / SR
    x[i] = Math.sin(2 * Math.PI * 3200 * t) * env(t, 0.0004, 0.012) * 0.6 + rnd() * env(t, 0.0002, 0.002) * 0.4
  }
  wav('tick', x)
}
// pop (bubble) — pitch drop
for (const [name, f0, f1, d] of [['pop', 900, 260, 0.05], ['pop-hi', 1500, 520, 0.04], ['pop-lo', 520, 140, 0.07]]) {
  const n = len(0.16)
  const x = new Float32Array(n)
  let ph = 0
  for (let i = 0; i < n; i++) {
    const t = i / SR
    const f = f1 + (f0 - f1) * Math.exp(-t / 0.02)
    ph += (2 * Math.PI * f) / SR
    x[i] = Math.sin(ph) * env(t, 0.001, d)
  }
  wav(name, x)
}
// whoosh — band-pass sweep on noise
{
  const n = len(0.42)
  const noise = Float32Array.from({ length: n }, () => rnd())
  const y = new Float32Array(n)
  const chunk = 256
  for (let s = 0; s < n; s += chunk) {
    const t = s / n
    const f = 300 + 2600 * Math.sin(Math.PI * t) ** 2
    const part = bandpass(noise.slice(Math.max(0, s - 512), s + chunk), f, 0.9)
    for (let i = 0; i < chunk && s + i < n; i++) y[s + i] = part[part.length - chunk + i] ?? 0
  }
  wav('whoosh', y.map((v, i) => v * Math.sin((Math.PI * i) / n) ** 1.5))
}
// ding — bell partials
{
  const n = len(1.4)
  const x = new Float32Array(n)
  const parts = [[1318.5, 1, 0.55], [2637, 0.35, 0.32], [3951, 0.18, 0.2], [659.3, 0.25, 0.7]]
  for (let i = 0; i < n; i++) {
    const t = i / SR
    for (const [f, a, d] of parts) x[i] += a * Math.sin(2 * Math.PI * f * t) * env(t, 0.002, d)
  }
  wav('ding', x)
}
// check — bright double tick
{
  const n = len(0.12)
  const x = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const t = i / SR
    x[i] = Math.sin(2 * Math.PI * 2350 * t) * env(t, 0.0008, 0.018) + 0.7 * Math.sin(2 * Math.PI * 3520 * (t - 0.035)) * (t > 0.035 ? env(t - 0.035, 0.0008, 0.02) : 0)
  }
  wav('check', x)
}
// shutter — click + noise burst + click
{
  const n = len(0.22)
  const x = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const t = i / SR
    x[i] = rnd() * env(t, 0.0005, 0.02) * 0.9 + rnd() * (t > 0.09 ? env(t - 0.09, 0.0005, 0.012) : 0) * 0.7
  }
  wav('shutter', bandpass(x, 2400, 0.7))
}
// thud — low hit for the big lines
{
  const n = len(0.5)
  const x = new Float32Array(n)
  let ph = 0
  for (let i = 0; i < n; i++) {
    const t = i / SR
    const f = 48 + 90 * Math.exp(-t / 0.03)
    ph += (2 * Math.PI * f) / SR
    x[i] = Math.sin(ph) * env(t, 0.002, 0.16) + rnd() * env(t, 0.0005, 0.004) * 0.3
  }
  wav('thud', lowpass(x, 2200))
}
// click — mouse
{
  const n = len(0.07)
  const x = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const t = i / SR
    x[i] = rnd() * env(t, 0.0003, 0.003) + 0.5 * Math.sin(2 * Math.PI * 1800 * t) * env(t, 0.0005, 0.006)
  }
  wav('click', bandpass(x, 3000, 1.1))
}
// confirm — two-note chime (E6 → A6)
{
  const n = len(0.9)
  const x = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const t = i / SR
    x[i] = Math.sin(2 * Math.PI * 1318.5 * t) * env(t, 0.002, 0.12) * 0.8 + (t > 0.09 ? Math.sin(2 * Math.PI * 1760 * (t - 0.09)) * env(t - 0.09, 0.002, 0.3) : 0)
  }
  wav('confirm', x)
}
// swipe — highlighter marker
{
  const n = len(0.16)
  const x = Float32Array.from({ length: n }, (_, i) => rnd() * Math.sin((Math.PI * i) / n))
  wav('swipe', bandpass(x, 5200, 0.8))
}
