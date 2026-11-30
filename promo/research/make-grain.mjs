// Writes a tileable 512×512 grayscale film-grain texture (PNG) for the video.
import fs from 'fs'
import zlib from 'zlib'

const N = 512
const raw = Buffer.alloc(N * (N * 2 + 1))
let s = 12345
const rand = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
for (let y = 0; y < N; y++) {
  raw[y * (N * 2 + 1)] = 0
  for (let x = 0; x < N; x++) {
    // gaussian-ish grain around mid gray, alpha constant
    const g = (rand() + rand() + rand()) / 3
    raw[y * (N * 2 + 1) + 1 + x * 2] = Math.round(g * 255)
    raw[y * (N * 2 + 1) + 2 + x * 2] = 255
  }
}
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc = (b) => {
  let c = 0xffffffff
  for (const v of b) c = crcTable[(c ^ v) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const c = Buffer.alloc(4)
  c.writeUInt32BE(crc(td))
  return Buffer.concat([len, td, c])
}
const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(N, 0)
ihdr.writeUInt32BE(N, 4)
ihdr[8] = 8 // bit depth
ihdr[9] = 4 // gray + alpha
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
fs.writeFileSync(process.argv[2] ?? 'promo/video/public/grain.png', png)
console.log('grain written')
