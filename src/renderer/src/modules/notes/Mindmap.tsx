import { useEffect, useRef, type ReactNode } from 'react'
import { Transformer } from 'markmap-lib'
import { Markmap } from 'markmap-view'

const transformer = new Transformer()

/** Renders a Markdown outline as a mind map. Colors stay neutral; only the root uses the accent. */
export function Mindmap({ markdown, className }: { markdown: string; className?: string }): ReactNode {
  const svg = useRef<SVGSVGElement>(null)
  const mm = useRef<Markmap | null>(null)

  useEffect(() => {
    if (!svg.current) return
    const styles = getComputedStyle(document.documentElement)
    const accent = styles.getPropertyValue('--accent').trim()
    const line = styles.getPropertyValue('--text-3').trim()
    const lineStrong = styles.getPropertyValue('--text-2').trim()
    mm.current = Markmap.create(svg.current, {
      autoFit: true,
      duration: 250,
      fitRatio: 0.92,
      maxWidth: 260,
      paddingX: 10,
      spacingVertical: 10,
      spacingHorizontal: 72,
      initialExpandLevel: -1,
      maxInitialScale: 1.4,
      color: (node) => {
        const depth = node.state?.depth ?? 0
        return depth <= 1 ? accent : depth === 2 ? lineStrong : line
      },
      lineWidth: (node) => Math.max(1, 2.2 - (node.state?.depth ?? 0) * 0.4)
    })
    return () => {
      mm.current?.destroy()
      mm.current = null
    }
  }, [])

  useEffect(() => {
    if (!mm.current) return
    const { root } = transformer.transform(markdown)
    mm.current.setData(root).then(() => mm.current?.fit())
  }, [markdown])

  return <svg ref={svg} className={className} style={{ width: '100%', height: '100%' }} />
}
