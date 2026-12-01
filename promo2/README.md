# Scholar Board promo film v2

An ~89-second 16:9 promo (1920×1080, 60 fps) built entirely in code with [Remotion](https://www.remotion.dev/): kinetic type, recreated app UI in the app's own design tokens, an "agent dot" taken from the logo, and every animation and sound effect locked to the music's beat grid. Plan and script: `docs/宣传片v2-方案.md`. Nothing from v1 (`promo/`) is reused.

## How it works

| Path | What |
| --- | --- |
| `video/src/beatmap.json` | Tempo (150 BPM) and where in the track the film starts (`musicStart` = the track's first downbeat; the track's peak lands on the end card) |
| `video/src/beat.ts` | Beat helpers: `lb(n)` = frames of beat n inside a scene, `pulseAt(t)` = decaying pulse after each beat, springs |
| `video/src/timeline.ts` | Scene order and length **in bars**; change the tempo and the whole film re-times itself |
| `video/src/content.ts` | Every on-screen string (the font loader preloads exactly these glyphs) |
| `video/src/kit/` | Motion primitives (agent dot, character pop-in, typewriter, marker, camera), recreated UI (tags, sidebar, stat tiles, task rows), line-art avatars |
| `video/src/scenes/` | The 11 scenes: opening, survey, logo, today, notice, grades, notes, agent, admissions, features, finale |
| `video/src/audio.tsx` | Music and about 200 sound-effect cues, each placed by scene + beat |
| `video/scripts/make-sfx.mjs` | Synthesizes all sound effects into `public/sfx/*.wav` (no samples) |
| `music/features.mjs` | Ranks candidate tracks by how close their sound is to a reference video |
| `tts/sample.mjs` | Edge neural-voice samples (voiceover was dropped: the film is text-driven) |

## Rebuild

1. `cd promo2/video && npm install`
2. Sound effects: `node scripts/make-sfx.mjs`
3. Music: Mixkit track #1076 *Smile* (Michael Ramir C.) → `public/music/track.mp3` from `https://assets.mixkit.co/music/1076/1076.mp3`
4. Preview: `npx remotion studio src/index.ts`; review stills: `node stills.mjs name:frame …` (half size, into `../out/stills/`)
5. Render: `npx remotion render src/index.ts Promo ../out/ScholarBoard-promo-v2-16x9.mp4`

Rendering uses the installed Microsoft Edge (`remotion.config.ts`).

## Licenses

- Music: Mixkit Stock Music Free License (free for commercial use, no attribution required).
- Sound effects: synthesized in `scripts/make-sfx.mjs`.
- Fonts: Inter (OFL), HarmonyOS Sans SC (HarmonyOS Sans Fonts License), Noto Serif SC (OFL), Caveat (OFL), LXGW WenKai (OFL). Icons: Lucide (ISC).
- Remotion is free for individuals and teams of up to 3 people.
- All people, grades and messages on screen are fictional demo data.
