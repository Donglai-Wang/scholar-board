import type { ReactNode } from 'react'
import { AbsoluteFill, Img, staticFile } from 'remotion'
import { T } from '../content'
import { C, FONT } from '../theme'

const STAGE = 'radial-gradient(110% 90% at 50% 30%, #f6f4ef 0%, #ece9e2 100%)'

function Win({ src, w, style, dark }: { src: string; w: number; style?: React.CSSProperties; dark?: boolean }): ReactNode {
  const k = w / 1440
  return (
    <div style={{ position: 'absolute', width: w, height: 900 * k, borderRadius: 11 * k, overflow: 'hidden', boxShadow: dark ? '0 0 0 1px rgba(255,255,255,0.12), 0 40px 90px rgba(0,0,0,0.35)' : '0 0 0 0.8px rgba(0,0,0,0.16), 0 40px 90px rgba(60,45,30,0.22)', ...style }}>
      <Img src={staticFile(`app/${src}.png`)} style={{ width: '100%', height: '100%' }} />
      <div style={{ position: 'absolute', left: 14 * k, top: 13 * k, display: 'flex', gap: 8 * k }}>
        {['#ff5f57', '#febc2e', '#28c840'].map((c) => (
          <div key={c} style={{ width: 12 * k, height: 12 * k, borderRadius: 6 * k, background: c }} />
        ))}
      </div>
    </div>
  )
}

function Brand({ size = 1 }: { size?: number }): ReactNode {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16 * size }}>
      <Img src={staticFile('icon.png')} style={{ width: 72 * size, height: 72 * size }} />
      <div style={{ fontFamily: FONT.sans, fontSize: 40 * size, fontWeight: 700, color: C.text, letterSpacing: -0.5 }}>{T.brand}</div>
    </div>
  )
}

function Chips({ size = 1 }: { size?: number }): ReactNode {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 * size }}>
      {T.coverFeatures.map((x) => (
        <div key={x} style={{ padding: `${10 * size}px ${20 * size}px`, borderRadius: 999, background: 'rgba(182,90,56,0.1)', color: C.accent, fontFamily: FONT.sans, fontSize: 28 * size, fontWeight: 600 }}>{x}</div>
      ))}
    </div>
  )
}

/** 1920 × 1080 cover: Bilibili, WeChat Channels, Douyin landscape. */
export function Cover16x9(): ReactNode {
  return (
    <AbsoluteFill style={{ background: STAGE, overflow: 'hidden' }}>
      <Win src="today" w={1280} style={{ left: 840, top: 220, transform: 'perspective(2600px) rotateY(-14deg) rotateX(4deg)', transformOrigin: '0 50%' }} />
      <div style={{ position: 'absolute', left: 110, top: 120 }}>
        <Brand />
      </div>
      <div style={{ position: 'absolute', left: 110, top: 300, width: 640, fontFamily: FONT.sans }}>
        <div style={{ fontSize: 96, fontWeight: 800, color: C.text, lineHeight: 1.12, letterSpacing: -1 }}>
          国际生的
          <br />
          <span style={{ color: C.accent }}>AI 学习副驾</span>
        </div>
        <div style={{ marginTop: 28, fontSize: 38, fontWeight: 500, color: C.text2 }}>{T.coverHook}</div>
        <div style={{ marginTop: 44 }}>
          <Chips size={0.95} />
        </div>
        <div style={{ marginTop: 44, fontSize: 26, color: C.text3, fontWeight: 500 }}>{T.coverBy}</div>
      </div>
    </AbsoluteFill>
  )
}

/** 1080 × 1440 cover (3:4): Xiaohongshu. */
export function Cover3x4(): ReactNode {
  return (
    <AbsoluteFill style={{ background: STAGE, overflow: 'hidden', fontFamily: FONT.sans }}>
      <div style={{ position: 'absolute', left: 80, top: 90 }}>
        <Brand size={0.9} />
      </div>
      <div style={{ position: 'absolute', left: 80, right: 80, top: 230 }}>
        <div style={{ fontSize: 104, fontWeight: 800, color: C.text, lineHeight: 1.14, letterSpacing: -1 }}>
          国际生终于
          <br />
          不用<span style={{ color: C.accent }}>手算 GPA</span> 了
        </div>
        <div style={{ marginTop: 30, fontSize: 40, fontWeight: 500, color: C.text2 }}>{T.tagline} · 免费桌面应用</div>
        <div style={{ marginTop: 40 }}>
          <Chips size={0.95} />
        </div>
      </div>
      <Win src="grades-panel" w={1180} style={{ left: 60, top: 755, transform: 'perspective(2400px) rotateX(10deg) rotateZ(-3deg)' }} />
    </AbsoluteFill>
  )
}
