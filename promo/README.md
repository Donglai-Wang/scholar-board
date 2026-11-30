# Scholar Board promo video

An 89-second 16:9 promo film (1920×1080, 60 fps), built with [Remotion](https://www.remotion.dev/) from real app captures, Mixkit stock footage and code-generated scenes. Script and decisions: `docs/宣传片脚本.md`; posting copy: `docs/宣传片发布文案.md`.

Output (not in git): `promo/out/ScholarBoard-promo-16x9.mp4`, `promo/out/cover-16x9.png`, `promo/out/cover-3x4.png`.

## Structure

| Path | What |
| --- | --- |
| `video/src/timeline.ts` | Scene boundaries, locked to the music's bars (120 BPM, first downbeat 0.25 s) |
| `video/src/content.ts` | Every on-screen string (fonts preload exactly these glyphs) |
| `video/src/scenes/Night.tsx` | 0–16 s: moon, phone lock screen, typing, tabs, desk, silhouette |
| `video/src/scenes/Product.tsx` | 16–66 s: logo, the app window with camera moves, captions, cursor, rings |
| `video/src/scenes/Phones.tsx` | Generated phone scenes: chat long-press → 复制, camera viewfinder |
| `video/src/scenes/Finale.tsx` | 66–89 s: feature wall, beat cuts, Windows · macOS, lamp, end card |
| `video/src/scenes/Notebook.tsx` | The handwritten AP Micro page (also fed to the app's photo import) |
| `video/src/scenes/Covers.tsx` | 16:9 and 3:4 covers |
| `capture/capture.mjs` | Drives the real app at 3× resolution, clock frozen at Sun 2026-11-29 23:47 |
| `research/*.mjs` | Music analysis (tempo, beat grid), sample-accurate music edit, asset listing |

## Rebuild from scratch

1. **Media from Mixkit** (free licenses, no attribution required):
   - Music: track 35 *Uplift Me* (Ahjay Stelino) → `promo/music/candidates/35.mp3` from `https://assets.mixkit.co/music/35/35.mp3`
   - Stock video (Stock Video Free License only, none marked Restricted), saved as `promo/video/public/stock/<id>.mp4` from `https://assets.mixkit.co/videos/<id>/<id>-1080.mp4`: 4433, 39789, 1781, 50111, 144, 50109, 1793
   - Sound effects, saved as `promo/video/public/sfx/<name>.mp3` from `https://assets.mixkit.co/active_storage/sfx/<id>/<id>-preview.mp3`: 2354 message-pop, 2356 dry-pop, 1133 camera-shutter, 2585 light-switch, 2537 laptop-typing, 2997 mouse-clicks, 1113 mouse-click, 2867 confirm-tone, 166 soft-sweep
2. **Music edit** (removes bars 21–28 at a phrase boundary; 105 s → 89.25 s):
   `node promo/research/splice-music.mjs promo/music/candidates/35.mp3 promo/video/public/music/uplift-edit.wav 40.25 56.25`
3. `cd promo/video && npm install`
4. **Notebook photo:** `npx remotion still src/index.ts NotebookPhoto public/notebook-photo.png`
5. **Grain texture** (already committed): `node promo/research/make-grain.mjs`
6. **App captures** (from the ScholarBoard folder, needs AI keys in `.env.contest.local`):
   `npx electron-vite build --mode contest` then `node promo/capture/capture.mjs` (re-run single scenes by name: `today capture grades notes agent admissions dark`). AI output differs per run; check the screenshots and adjust the coordinates in `video/src/scenes/Product.tsx` if needed.
7. **Render** (from `promo/video`):
   `npx remotion render src/index.ts Promo ../out/ScholarBoard-promo-16x9.mp4`
   `npx remotion still src/index.ts Cover16x9 ../out/cover-16x9.png` / `Cover3x4 ../out/cover-3x4.png`
   Review frames quickly with `node stills.mjs 17.5 23.6 …` (half-size stills into `promo/research/review/`).
8. **Loudness:** the master is lowered 0.5 dB to −14.7 LUFS / −1.2 dBTP:
   `npx remotion ffmpeg -i in.mp4 -c:v copy -af volume=-0.5dB -c:a aac -b:a 320k -movflags +faststart out.mp4`

Rendering uses the installed Microsoft Edge (`remotion.config.ts`); Google's headless-shell download is slow from this network.

## Licenses

- Remotion is free for individuals and companies of up to 3 people (team 求乐 has 3).
- All music, footage and sound effects: Mixkit free licenses (Stock Music Free License, Stock Video Free License, Sound Effects Free License).
- Fonts: Inter (OFL), HarmonyOS Sans SC (HarmonyOS Sans Fonts License), Noto Serif SC (OFL), Caveat (OFL).
- The app screens show demo data only.
