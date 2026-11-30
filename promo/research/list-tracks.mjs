// Lists Mixkit tracks from downloaded genre pages (JSON-LD MusicRecording entries).
import fs from 'fs'

const seen = new Map()
for (const f of fs.readdirSync('.').filter((f) => f.startsWith('g-') || f.startsWith('tag-'))) {
  const s = fs.readFileSync(f, 'utf8')
  for (const m of s.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let j
    try {
      j = JSON.parse(m[1])
    } catch {
      continue
    }
    const items = []
    const walk = (o) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === "object") { if (o["@type"] === "MusicRecording") items.push(o); Object.values(o).forEach(walk) } }
    walk(j)
    for (const x of items) {
      if (x['@type'] === 'MusicRecording' && !seen.has(x.url)) {
        seen.set(x.url, { name: x.name, genre: x.genre, artist: x.byArtist, dur: x.duration.replace('PT', '').toLowerCase(), url: x.url, id: x.url.split('/').at(-2) })
      }
    }
  }
}
const rows = [...seen.values()]
fs.writeFileSync('tracks.json', JSON.stringify(rows, null, 1))
console.log(rows.length, 'tracks')
for (const r of rows) console.log([r.id, r.genre, r.name, r.artist, r.dur].join(' | '))
