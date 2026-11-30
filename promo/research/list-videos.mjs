// Lists Mixkit stock videos (JSON-LD VideoObject) from downloaded pages: id | name | duration | mp4 url
import fs from 'fs'

const seen = new Map()
for (const f of fs.readdirSync('.').filter((f) => f.startsWith('v-') && f.endsWith('.html'))) {
  const s = fs.readFileSync(f, 'utf8')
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
        if (o['@type'] === 'VideoObject' && o.contentUrl && !seen.has(o.contentUrl)) {
          seen.set(o.contentUrl, { name: o.name, license: o.copyrightNotice, dur: o.duration, url: o.contentUrl, thumb: o.thumbnailUrl, page: f })
        }
        Object.values(o).forEach(walk)
      }
    }
    walk(j)
  }
}
const rows = [...seen.values()]
fs.writeFileSync('videos.json', JSON.stringify(rows, null, 1))
console.log(rows.length, 'videos')
for (const r of rows) console.log([r.page.replace(/^v-|.html$/g, ''), r.license?.includes('Restricted') ? 'RESTRICTED' : 'free', r.name, r.url.split('/').slice(-1)[0]].join(' | '))
