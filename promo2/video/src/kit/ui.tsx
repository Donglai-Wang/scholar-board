// Recreated pieces of the Scholar Board interface, drawn with the app's own tokens so close-ups stay sharp.
import type { CSSProperties, ReactNode } from 'react'
import {
  AlertTriangle,
  CalendarDays,
  Check,
  Clock,
  GraduationCap,
  Landmark,
  type LucideIcon,
  NotebookPen,
  Search,
  Sparkles,
  SunMedium,
  Target,
  X
} from 'lucide-react'
import { C, FONT, SHADOW, tint } from '../theme'

export type Tone = 'neutral' | 'accent' | 'ok' | 'warn' | 'bad' | 'info'
export const toneColor = (t: Tone): string => ({ neutral: C.ink2, accent: C.accent, ok: C.ok, warn: C.warn, bad: C.bad, info: C.info })[t]

/** Tinted tag, like the app's <Tag>. `k` scales everything. */
export function Tag({ tone = 'neutral', children, k = 1, icon: Icon, style, strike }: { tone?: Tone; children: ReactNode; k?: number; icon?: LucideIcon; style?: CSSProperties; strike?: number }): ReactNode {
  const col = toneColor(tone)
  return (
    <span
      style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6 * k,
        height: 30 * k,
        padding: `0 ${11 * k}px`,
        borderRadius: 7 * k,
        background: tone === 'neutral' ? C.hover : tint(col, 12),
        color: tone === 'neutral' ? C.ink2 : col,
        fontFamily: FONT.sans,
        fontSize: 17 * k,
        fontWeight: 500,
        whiteSpace: 'nowrap',
        ...style
      }}
    >
      {Icon && <Icon size={17 * k} strokeWidth={2} />}
      {children}
      {strike !== undefined && strike > 0 && (
        <span style={{ position: 'absolute', left: 8 * k, height: 2.5 * k, top: '50%', width: `calc((100% - ${16 * k}px) * ${strike})`, background: 'currentColor', borderRadius: 2 }} />
      )}
    </span>
  )
}

export const CourseDot = ({ color, size = 10 }: { color: string; size?: number }): ReactNode => (
  <span style={{ display: 'inline-block', width: size, height: size, borderRadius: size, background: color, flexShrink: 0 }} />
)

/** App window: rounded, hairline border, soft shadow. */
export function Window({ w, h, children, style, sidebar }: { w: number; h: number; children: ReactNode; style?: CSSProperties; sidebar?: ReactNode }): ReactNode {
  return (
    <div style={{ position: 'relative', width: w, height: h, borderRadius: 18, overflow: 'hidden', background: C.bg, border: `1px solid ${C.line}`, boxShadow: SHADOW, display: 'flex', ...style }}>
      {sidebar}
      <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>{children}</div>
    </div>
  )
}

const NAV: [LucideIcon, string][] = [
  [SunMedium, '今日'],
  [GraduationCap, '成绩'],
  [CalendarDays, '日程'],
  [NotebookPen, '笔记'],
  [Target, '练习'],
  [Landmark, '升学']
]

/** Sidebar like the app's: profile, search, Scholar AI, modules, courses. */
export function Sidebar({ active = 0, k = 1, badge = 1, highlightProfile = 0 }: { active?: number; k?: number; badge?: number; highlightProfile?: number }): ReactNode {
  const row = (icon: LucideIcon, label: string, on = false, trailing?: ReactNode): ReactNode => {
    const I = icon
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 * k, height: 40 * k, padding: `0 ${12 * k}px`, borderRadius: 8 * k, background: on ? C.active : 'transparent', color: C.ink, fontSize: 17 * k, fontWeight: on ? 600 : 400 }}>
        <I size={18 * k} strokeWidth={1.8} color={C.ink2} />
        <span style={{ flex: 1 }}>{label}</span>
        {trailing}
      </div>
    )
  }
  return (
    <div style={{ width: 270 * k, flexShrink: 0, background: C.sidebar, borderRight: `1px solid ${C.line}`, padding: `${16 * k}px ${12 * k}px`, fontFamily: FONT.sans, display: 'flex', flexDirection: 'column', gap: 2 * k }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 * k, height: 44 * k, padding: `0 ${8 * k}px`, borderRadius: 8 * k, background: highlightProfile ? tint(C.accent, 14 * highlightProfile) : 'transparent', marginBottom: 10 * k }}>
        <span style={{ width: 26 * k, height: 26 * k, borderRadius: 6 * k, background: C.ink, color: C.bg, fontSize: 14 * k, fontWeight: 600, display: 'grid', placeItems: 'center' }}>东</span>
        <span style={{ fontSize: 18 * k, fontWeight: 600, color: C.ink }}>东来</span>
      </div>
      {row(Search, '搜索')}
      {row(Sparkles, 'Scholar AI')}
      <div style={{ height: 14 * k }} />
      {NAV.map(([icon, label], i) =>
        row(
          icon,
          label,
          i === active,
          i === 0 && badge ? (
            <span style={{ minWidth: 22 * k, height: 22 * k, borderRadius: 5 * k, background: tint(C.bad, 13), color: C.bad, fontSize: 13 * k, fontWeight: 600, display: 'grid', placeItems: 'center' }}>{badge}</span>
          ) : undefined
        )
      )}
      <div style={{ marginTop: 22 * k, marginBottom: 6 * k, padding: `0 ${12 * k}px`, fontSize: 14 * k, color: C.ink3 }}>课程</div>
      {['AP Calculus BC', 'AP Computer Science A', 'AP Macroeconomics', 'AP Microeconomics', 'AP Physics C: Mechanics', 'Chinese Literature'].map((c, i) => (
        <div key={c} style={{ display: 'flex', alignItems: 'center', gap: 12 * k, height: 36 * k, padding: `0 ${12 * k}px`, fontSize: 16 * k, color: C.ink }}>
          <CourseDot color={C.course[(i * 3 + 1) % 8]} size={9 * k} />
          <span style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c}</span>
          <span style={{ color: C.ink3, fontSize: 15 * k }}>{['A', 'A', 'B', 'B', 'A', 'B+'][i]}</span>
        </div>
      ))}
    </div>
  )
}

/** Big-number stat tile, like the Today page. */
export function Stat({ label, value, sub, tone, k = 1, children }: { label: string; value: ReactNode; sub?: ReactNode; tone?: Tone; k?: number; children?: ReactNode }): ReactNode {
  return (
    <div style={{ flex: 1, minWidth: 0, padding: `0 ${26 * k}px`, borderLeft: `1px solid ${C.line}`, fontFamily: FONT.sans }}>
      <div style={{ fontSize: 16 * k, color: C.ink3 }}>{label}</div>
      <div style={{ marginTop: 6 * k, display: 'flex', alignItems: 'baseline', gap: 10 * k }}>
        <span style={{ fontSize: 44 * k, fontWeight: 600, letterSpacing: '-0.02em', color: tone ? toneColor(tone) : C.ink, fontVariantNumeric: 'tabular-nums' }}>{value}</span>
        {sub && <span style={{ fontSize: 17 * k, color: C.ink2 }}>{sub}</span>}
      </div>
      {children}
    </div>
  )
}

/** Task row: round checkbox, title, course, due tag. */
export function TaskRow({ title, course, color, due, tone = 'warn', k = 1, done = 0, style }: { title: string; course: string; color: string; due: ReactNode; tone?: Tone; k?: number; done?: number; style?: CSSProperties }): ReactNode {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16 * k, padding: `${14 * k}px ${18 * k}px`, borderRadius: 12 * k, background: C.raised, border: `1px solid ${C.line}`, fontFamily: FONT.sans, ...style }}>
      <span style={{ width: 24 * k, height: 24 * k, borderRadius: 24 * k, border: `2px solid ${done ? C.ok : C.lineStrong}`, background: done ? C.ok : 'transparent', display: 'grid', placeItems: 'center' }}>
        {done > 0 && <Check size={15 * k} color="#fff" strokeWidth={3} />}
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 21 * k, fontWeight: 500, color: C.ink, whiteSpace: 'nowrap' }}>{title}</div>
        <div style={{ marginTop: 3 * k, display: 'flex', alignItems: 'center', gap: 8 * k, fontSize: 15 * k, color: C.ink2 }}>
          <CourseDot color={color} size={8 * k} />
          {course}
        </div>
      </div>
      <Tag tone={tone} k={k} icon={Clock}>
        {due}
      </Tag>
    </div>
  )
}

/** Category grade bar (like the course panel). */
export function GradeBar({ name, weight, pct, k = 1, fill = 1 }: { name: string; weight: number; pct: number; k?: number; fill?: number }): ReactNode {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', alignItems: 'center', gap: 24 * k, fontFamily: FONT.sans, fontSize: 19 * k }}>
      <div>
        <div style={{ color: C.ink }}>{name}</div>
        <div style={{ marginTop: 7 * k, height: 5 * k, borderRadius: 4, background: C.hover, overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${pct * fill}%`, background: C.ink2, borderRadius: 4 }} />
        </div>
      </div>
      <span style={{ color: C.ink3, width: 52 * k, textAlign: 'right' }}>{weight}%</span>
      <span style={{ color: C.ink, fontWeight: 600, width: 76 * k, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{(pct * Math.min(1, fill)).toFixed(1)}%</span>
    </div>
  )
}

/** Brief item row with icon + tone + course + text + tag. */
export function BriefItem({ icon: I, tone, course, color, text, tag, tagTone, k = 1 }: { icon: LucideIcon; tone: Tone; course: string; color: string; text: string; tag: string; tagTone: Tone; k?: number }): ReactNode {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 * k, height: 40 * k, fontFamily: FONT.sans, fontSize: 18 * k }}>
      <I size={18 * k} color={toneColor(tone)} />
      <CourseDot color={color} size={8 * k} />
      <span style={{ color: C.ink3 }}>{course}</span>
      <span style={{ color: C.ink, flex: 1 }}>{text}</span>
      <Tag tone={tagTone} k={k * 0.9}>
        {tag}
      </Tag>
    </div>
  )
}

export const Icons = { AlertTriangle, Clock, GraduationCap, Check, X, Sparkles }
