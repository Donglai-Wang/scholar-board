<div align="center">

<img src="build/icon-mac.png" width="96" alt="Scholar Board">

# Scholar Board

**An AI study copilot that knows your courses**

Grades, timetable, homework, notes, practice and college planning in one desktop app. Your data stays on your computer.

[![Download for Windows](https://img.shields.io/badge/Download-Windows-2B2A27?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/Donglai-Wang/scholar-board/releases/latest)
[![Download for macOS](https://img.shields.io/badge/Download-macOS-2B2A27?style=for-the-badge&logo=apple&logoColor=white)](https://github.com/Donglai-Wang/scholar-board/releases/latest)

[![Release](https://img.shields.io/github/v/release/Donglai-Wang/scholar-board?color=C4552E&label=release)](https://github.com/Donglai-Wang/scholar-board/releases)
![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS-555)
[![License: MIT](https://img.shields.io/badge/license-MIT-555)](LICENSE)
[![GitHub stars](https://img.shields.io/github/stars/Donglai-Wang/scholar-board?style=social)](https://github.com/Donglai-Wang/scholar-board/stargazers)

[中文](README.md) · **English**

</div>

![Scholar Board](docs/images/cover.png)

> The interface is bilingual (中文 / English, switch in Settings). Screenshots show the Chinese UI with fictional demo data.

## Why

For high-school students in international programs, school life is scattered: grades live in Canvas, homework notices arrive in WeChat groups and AP Classroom, and notes are on paper. On Sunday night you check three places to find out what's due, and working out the score you need on the final for an A means doing the school's grading math by hand.

Scholar Board brings it together and lets AI act on it: turn notices into tasks, tidy up notes, write practice questions, explain mistakes, schedule review and plan college applications.

## What it does

### Today: know what to do the moment you open it

Year GPA, open tasks, overdue items and your next class in one row. The AI brief gives a one-line takeaway and up to four items; click one to open the task. Classes that are over fold away.

<img src="docs/images/today.png" alt="Today">

### Grades: GPA by your school's rules

Category weights, letter cut-offs and the Regular / Honors / AP points table turn into quarter and year grades and weighted / unweighted GPA. The **target calculator** tells you what each category has to average for the grade you want.

<img src="docs/images/grades-target.png" alt="Grades and target calculator">

### Planner: paste a teacher's notice, get tasks

The weekly timetable is parsed from period codes in course names; due dates and AI-planned study blocks appear on the week view. Paste a WeChat notice or a screenshot into "Capture from notice" and it is split into tasks with course and due date, which you confirm before they're added.

<img src="docs/images/planner.png" alt="Planner week view">

### Notes: snap a photo of handwritten notes

Photo import reads the text and crops hand-drawn diagrams back into place. AI can tidy the note, draw a mind map and write AP-style multiple-choice questions from it. Wrong answers go into a mistake log with the likely cause, and weak topics are ranked.

<table>
  <tr>
    <td><img src="docs/images/photo-note.png" alt="Photo to note"></td>
    <td><img src="docs/images/mindmap.png" alt="Mind map"></td>
  </tr>
  <tr>
    <td align="center">Photo to note, diagrams kept in place</td>
    <td align="center">One-click mind map</td>
  </tr>
</table>

### Scholar AI: say one sentence, get a study plan

Scholar AI is an agent with 11 tools. It looks up your timetable, tasks, grades, notes, weak topics and admissions profile before answering. When it wants to add tasks, study blocks, schools or roadmap milestones, it shows a proposal card, and **nothing is written until you confirm**.

<img src="docs/images/demo-agent.gif" alt="Scholar AI planning study sessions">

### College planning: from tonight's homework to university

GPA, AP courses, test scores, activities and honors become an application profile. AI suggests schools, and a transparent rule sorts them into reach / target / likely (no admission percentages). School data is labelled "AI estimate" until you verify it by pasting the official admissions page. The roadmap runs semester by semester to your deadlines, and upcoming milestones flow into your tasks. Essays get ideas and feedback only; **it never writes them for you**.

<table>
  <tr>
    <td><img src="docs/images/admissions-overview.png" alt="Admissions overview"></td>
    <td><img src="docs/images/admissions-roadmap.png" alt="Admissions roadmap"></td>
  </tr>
  <tr>
    <td align="center">Your application progress at a glance</td>
    <td align="center">A roadmap by semester</td>
  </tr>
</table>

### Windows and macOS, light and dark

<table>
  <tr>
    <td><img src="docs/images/macos.png" alt="macOS"></td>
    <td><img src="docs/images/today-dark.png" alt="Dark mode"></td>
  </tr>
  <tr>
    <td align="center">Native macOS window, menu and ⌘ shortcuts</td>
    <td align="center">Dark mode</td>
  </tr>
</table>

## Download and install

Get the installer from [Releases](https://github.com/Donglai-Wang/scholar-board/releases/latest):

| System | File |
| --- | --- |
| Windows 10 / 11 (x64) | `ScholarBoard-x.y.z-setup.exe` |
| macOS 13 or later (Apple Silicon and Intel) | `ScholarBoard-x.y.z-mac-universal.dmg` |

- **Windows**: if SmartScreen says "Windows protected your PC", choose "More info → Run anyway". The installer isn't code-signed.
- **macOS**: drag Scholar Board into Applications. The app isn't notarized, so the first launch is blocked: open System Settings → Privacy & Security and click "Open Anyway" at the bottom. On macOS 13/14 you can also Control-click the app and choose "Open". You only need to do this once.
- Choose **"Try with demo data"** on the welcome screen to explore everything without a Canvas account. The demo student, teachers and grades are fictional.

**AI features use your own API keys**, entered in Settings → AI:

- [DeepSeek](https://platform.deepseek.com/): every text feature (brief, notice capture, note tidy-up, questions, mistake analysis, college planning, Scholar AI).
- [Zhipu AI](https://open.bigmodel.cn/): reading handwritten-note photos (GLM-4.5V).

Keys are stored encrypted on your computer only. Without keys, grades, timetable, planner and notes work as usual.

## Which schools

- **Canvas**: in Settings → Data → Connect Canvas, enter your school's Canvas address and an access token you generate yourself; courses, grades and assignments sync automatically.
- **Grading rules and the bell schedule** are currently a preset for Suzhou North America High School (SNA): category weights, letter cut-offs, the Regular / Honors / AP points table and daily periods. For another school, adapt [`grading.ts`](src/renderer/src/lib/grading.ts) and [`timetable.ts`](src/renderer/src/lib/timetable.ts); pull requests are welcome.
- No Canvas? Add courses and tasks by hand.

## Privacy

- There is no server. Everything is stored locally (IndexedDB); the Canvas token and API keys are encrypted by the OS (Windows DPAPI, macOS Keychain).
- Only when you use an AI feature is the content needed for that request (for example one notice or one page of notes) sent to DeepSeek or Zhipu.
- Anything the AI wants to write (tasks, study blocks, schools, milestones) waits for your confirmation.

## Run from source

Requires Node.js 22 or later.

```bash
git clone https://github.com/Donglai-Wang/scholar-board.git
cd scholar-board
npm install
cp .env.example .env.development.local   # optional: DeepSeek and Zhipu keys for development
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm test` | Logic tests for grading, timetable and admissions bands, plus a check of both translations |
| `npm run build && npm run smoke` | Launches the app, screenshots every page, fails on console errors |
| `npm run dist` / `npm run dist:mac` | Windows installer / universal macOS DMG (the DMG must be built on a Mac) |

Pushes to `main` are built and tested by GitHub Actions on macOS 15 and macOS 26 (Apple Silicon) and macOS 15 (Intel); pushing a `v*` tag publishes installers for both platforms. The `.npmrc` uses the npmmirror mirror for Electron downloads, which is faster in mainland China.

**Built with** Electron 45 · React 19 · TypeScript · Tailwind CSS 4 · Dexie (IndexedDB) · BlockNote · markmap · DeepSeek V4.1 · Zhipu GLM-4.5V / GLM-OCR

## About

Created by **Donglai Wang (汪东来)** ([@Donglai-Wang](https://github.com/Donglai-Wang)) for the first AI Agent Design Contest at Suzhou North America High School. The contest write-up (how to run, models and services, data, component licenses, known issues) is in [docs/赛事说明.md](docs/赛事说明.md) (Chinese).

Much of the code was written with an AI coding assistant (Claude Code); requirements, product design, grading rules and test data were provided and reviewed by the author.

If it helps you, a ⭐ star is appreciated. Issues and pull requests are welcome.

[MIT](LICENSE) © 2026 Donglai Wang (汪东来)
