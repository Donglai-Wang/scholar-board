// Voice samples for the v2 promo narration (Microsoft Edge neural voices via msedge-tts).
// Usage (from promo2/tts): node sample.mjs   → samples/<voice>.mp3
import fs from 'fs'
import path from 'path'
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts'

const text =
  '让 AI 帮你算 GPA，它会先反问你一大堆问题。因为，它不认识你。' +
  '……跟它说一句：下周 Micro 要考，帮我排两次复习。你点确认，它才写进日程。' +
  '……杂事，交给它。学习，留给你。Scholar Board，懂你课程的 AI 学习副驾。'

const voices = [
  ['zh-CN-XiaoxiaoNeural', '晓晓 · 温暖的女声'],
  ['zh-CN-XiaoyiNeural', '晓伊 · 活泼的女声'],
  ['zh-CN-YunxiNeural', '云希 · 年轻的男声'],
  ['zh-CN-YunyangNeural', '云扬 · 沉稳的男声']
]

const out = path.resolve('samples')
fs.mkdirSync(out, { recursive: true })
for (const [voice, label] of voices) {
  const tts = new MsEdgeTTS()
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3)
  const { audioStream } = tts.toStream(text, { rate: '-4%' })
  const file = path.join(out, `${voice.replace('zh-CN-', '').replace('Neural', '')}.mp3`)
  await new Promise((resolve, reject) => {
    const ws = fs.createWriteStream(file)
    audioStream.on('error', reject)
    audioStream.pipe(ws)
    ws.on('finish', resolve)
  })
  tts.close()
  console.log(`${label}: ${path.basename(file)} (${Math.round(fs.statSync(file).size / 1024)} KB)`)
}
