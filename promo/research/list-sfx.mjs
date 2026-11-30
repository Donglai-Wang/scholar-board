// Lists Mixkit sound effects (JSON-LD AudioObject) from downloaded pages.
import fs from 'fs'

const seen = new Map()
for (const f of fs.readdirSync('sfx').filter((f) => f.endsWith('.html'))) {
  const s = fs.readFileSync(`sfx/${f}`, 'utf8')
  for (const m of s.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    let j
    try {
      j = JSON.parse(m[1])
    } catch {
      continue
    }
    const walk = (o) => {
      if (Array.isArray(o)) o.forEach(walk)
      else if (o && typeof o === 'object') {
        const url = o.contentUrl ?? o.url
        if (/Audio/.test(o['@type'] ?? '') && typeof url === 'string' && url.endsWith('.wav') || (/Audio/.test(o['@type'] ?? '') && typeof url === 'string' && url.endsWith('.mp3'))) {
          if (!seen.has(url)) seen.set(url, { page: f, name: o.name, dur: o.duration, license: o.copyrightNotice, url })
        }
        Object.values(o).forEach(walk)
      }
    }
    walk(j)
  }
}
const rows = [...seen.values()]
fs.writeFileSync('sfx/sfx.json', JSON.stringify(rows, null, 1))
console.log(rows.length, 'sounds')
for (const r of rows) console.log([r.page.replace(/^s-|\.html$/g, ''), r.name, r.dur, r.license, r.url.split('/').slice(-2).join('/')].join(' | '))
