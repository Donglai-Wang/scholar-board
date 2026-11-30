// Sample-accurate music edit: keeps [0, cutOut) and [cutIn, end], joined with a short equal-power crossfade.
// Usage: node promo/research/splice-music.mjs in.mp3 out.wav 40.25 56.25
import { execFileSync } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'

const [inputRel, output, cutOutS, cutInS] = process.argv.slice(2)
const input = path.resolve(inputRel)
const sr = 48000
const raw = path.join(os.tmpdir(), `sb-music-${process.pid}.wav`)
execFileSync('npx', ['remotion', 'ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', input, '-c:a', 'pcm_s16le', '-ac', '2', '-ar', String(sr), raw], {
  cwd: 'promo/video',
  shell: true,
  stdio: 'inherit'
})
const buf = fs.readFileSync(raw)
const dataAt = buf.indexOf('data', 12) + 8
const i16 = new Int16Array(buf.buffer.slice(buf.byteOffset + dataAt, buf.byteOffset + dataAt + Math.floor((buf.length - dataAt) / 4) * 4))
const pcm = Float32Array.from(i16, (v) => v / 32768)
fs.rmSync(raw)
const frames = pcm.length / 2
const cutOut = Math.round(Number(cutOutS) * sr)
const cutIn = Math.round(Number(cutInS) * sr)
const xf = Math.round(0.02 * sr) // 20 ms
const outFrames = cutOut + (frames - cutIn)
const out = new Float32Array(outFrames * 2)
// part A up to the crossfade start
out.set(pcm.subarray(0, (cutOut - xf / 2) * 2), 0)
// crossfade centred on the cut points
for (let i = 0; i < xf; i++) {
  const a = Math.cos(((i + 0.5) / xf) * (Math.PI / 2))
  const b = Math.sin(((i + 0.5) / xf) * (Math.PI / 2))
  const ia = cutOut - xf / 2 + i
  const ib = cutIn - xf / 2 + i
  for (let c = 0; c < 2; c++) out[ia * 2 + c] = pcm[ia * 2 + c] * a + pcm[ib * 2 + c] * b
}
// part B after the crossfade
out.set(pcm.subarray((cutIn + xf / 2) * 2), (cutOut + xf / 2) * 2)

// 24-bit PCM WAV
const bytes = 3
const data = Buffer.alloc(outFrames * 2 * bytes)
let peak = 0
for (let i = 0; i < out.length; i++) peak = Math.max(peak, Math.abs(out[i]))
const gain = peak > 0.999 ? 0.999 / peak : 1
for (let i = 0; i < out.length; i++) {
  const v = Math.max(-1, Math.min(1, out[i] * gain))
  data.writeIntLE(Math.round(v * 8388607), i * bytes, bytes)
}
const header = Buffer.alloc(44)
header.write('RIFF', 0)
header.writeUInt32LE(36 + data.length, 4)
header.write('WAVE', 8)
header.write('fmt ', 12)
header.writeUInt32LE(16, 16)
header.writeUInt16LE(1, 20)
header.writeUInt16LE(2, 22)
header.writeUInt32LE(sr, 24)
header.writeUInt32LE(sr * 2 * bytes, 28)
header.writeUInt16LE(2 * bytes, 32)
header.writeUInt16LE(bytes * 8, 34)
header.write('data', 36)
header.writeUInt32LE(data.length, 40)
fs.writeFileSync(output, Buffer.concat([header, data]))
console.log(`wrote ${output}: ${(outFrames / sr).toFixed(3)} s, peak ${peak.toFixed(3)}`)
