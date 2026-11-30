import type { CSSProperties, ReactNode } from 'react'
import { FONT } from '../theme'

/** A generic modern smartphone (390 × 844 pt screen). Render children as the screen content. */
export function Phone({ children, style, scale = 1, dark = true, time = '23:47' }: { children: ReactNode; style?: CSSProperties; scale?: number; dark?: boolean; time?: string }): ReactNode {
  const W = 390
  const Hh = 844
  const bezel = 12
  return (
    <div
      style={{
        position: 'absolute',
        width: (W + bezel * 2) * scale,
        height: (Hh + bezel * 2) * scale,
        ...style
      }}
    >
      <div
        style={{
          width: W + bezel * 2,
          height: Hh + bezel * 2,
          transform: `scale(${scale})`,
          transformOrigin: '0 0',
          borderRadius: 64,
          background: 'linear-gradient(145deg, #3b3a38 0%, #121212 18%, #1b1b1b 60%, #3a3936 100%)',
          padding: bezel,
          boxShadow: '0 50px 90px rgba(0,0,0,0.45), 0 12px 30px rgba(0,0,0,0.35), inset 0 0 0 1.5px rgba(255,255,255,0.10)',
          position: 'relative'
        }}
      >
        <div style={{ position: 'relative', width: W, height: Hh, borderRadius: 52, overflow: 'hidden', background: dark ? '#000' : '#fff', fontFamily: FONT.sans }}>
          {children}
          <StatusBar dark={dark} time={time} />
          {/* island */}
          <div style={{ position: 'absolute', top: 11, left: W / 2 - 62, width: 124, height: 36, borderRadius: 20, background: '#000', zIndex: 30 }} />
          {/* glass sheen */}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(125deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0) 35%)', pointerEvents: 'none', zIndex: 31 }} />
        </div>
      </div>
    </div>
  )
}

function StatusBar({ dark, time }: { dark: boolean; time: string }): ReactNode {
  const c = dark ? '#fff' : '#111'
  return (
    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 54, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 30px 0 44px', color: c, fontSize: 16, fontWeight: 600, zIndex: 29 }}>
      <span style={{ fontVariantNumeric: 'tabular-nums', opacity: time ? 1 : 0 }}>{time}</span>
      <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        <svg width="18" height="12" viewBox="0 0 18 12">
          {[3, 6, 9, 12].map((h, i) => (
            <rect key={i} x={i * 4.6} y={12 - h} width="3.2" height={h} rx="1" fill={c} />
          ))}
        </svg>
        <svg width="16" height="12" viewBox="0 0 16 12">
          <path d="M8 11.5 L5.6 9 A3.4 3.4 0 0 1 10.4 9 Z" fill={c} />
          <path d="M2.8 6.2 A7.4 7.4 0 0 1 13.2 6.2" stroke={c} strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <path d="M0.6 3.6 A10.6 10.6 0 0 1 15.4 3.6" stroke={c} strokeWidth="1.8" fill="none" strokeLinecap="round" />
        </svg>
        <svg width="27" height="13" viewBox="0 0 27 13">
          <rect x="0.5" y="0.5" width="23" height="12" rx="3.5" stroke={c} strokeOpacity="0.45" fill="none" />
          <rect x="2" y="2" width="15" height="9" rx="2" fill={c} />
          <rect x="24.5" y="4.2" width="1.8" height="4.6" rx="0.9" fill={c} fillOpacity="0.45" />
        </svg>
      </span>
    </div>
  )
}

/** A generic green chat-app icon (not any real app's logo). */
export function ChatIcon({ size = 38 }: { size?: number }): ReactNode {
  return (
    <div style={{ width: size, height: size, borderRadius: size * 0.24, background: 'linear-gradient(180deg, #3ad16a, #1fae4c)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 24 24">
        <path d="M12 3.5c-5 0-9 3.3-9 7.4 0 2.3 1.3 4.4 3.4 5.8l-.8 2.8 3.3-1.7c1 .3 2 .4 3.1.4 5 0 9-3.3 9-7.3S17 3.5 12 3.5z" fill="#fff" />
      </svg>
    </div>
  )
}
