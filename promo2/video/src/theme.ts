// Design tokens: the app's own palette and type (src/renderer/src/styles/index.css).
export const C = {
  bg: '#FBFAF8',
  sidebar: '#F4F3EF',
  hover: '#EFEDE8',
  active: '#E8E5DE',
  raised: '#FFFFFF',
  sunken: '#F6F5F1',
  line: '#E6E3DC',
  lineStrong: '#D8D4CB',
  ink: '#2C2B28',
  ink2: '#6E6B65',
  ink3: '#A19D95',
  accent: '#B65A38',
  accentSoft: '#F3E3DB',
  ok: '#4F7F5A',
  warn: '#A9792C',
  bad: '#B0483A',
  info: '#4D6A94',
  course: ['#8A867E', '#9A6B4F', '#C2703D', '#B8913A', '#5E8A63', '#55789E', '#7D6A9E', '#B0697E']
} as const

export const tint = (hex: string, pct: number): string => `color-mix(in srgb, ${hex} ${pct}%, transparent)`

export const FONT = {
  sans: '"Inter", "HarmonyOS Sans SC", sans-serif',
  serif: '"Noto Serif SC", serif',
  hand: '"Caveat", "LXGW WenKai", cursive',
  handCn: '"LXGW WenKai", "Caveat", cursive'
} as const

export const SHADOW = '0 18px 50px rgb(44 43 40 / 0.10), 0 2px 8px rgb(44 43 40 / 0.06)'
export const SHADOW_SM = '0 6px 18px rgb(44 43 40 / 0.08), 0 1px 3px rgb(44 43 40 / 0.05)'
