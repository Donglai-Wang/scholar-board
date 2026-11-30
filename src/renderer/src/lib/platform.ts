// Platform differences the renderer needs to know about (macOS vs Windows).

export const isMac = window.api?.app.platform === 'darwin'

const MAC_SYMBOL: Record<string, string> = { Ctrl: '⌘', Alt: '⌥', Shift: '⇧', Enter: '↩' }

/** Formats a shortcut written Windows-style ("Ctrl+K", "Ctrl+Enter") for the current platform ("⌘K", "⌘↩" on macOS). */
export function kbd(shortcut: string): string {
  if (!isMac) return shortcut
  return shortcut
    .split('+')
    .map((p) => MAC_SYMBOL[p] ?? p)
    .join('')
}

/** True when the platform's primary modifier is held: Cmd on macOS, Ctrl elsewhere.
 *  (On macOS, Ctrl+K / Ctrl+N / Ctrl+P are text-editing keys, so they must not trigger app shortcuts.) */
export function modKey(e: { ctrlKey: boolean; metaKey: boolean }): boolean {
  return isMac ? e.metaKey : e.ctrlKey
}

/** Marks <html> with the platform so CSS can leave room for the macOS traffic lights. */
export function initPlatform(): () => void {
  const root = document.documentElement
  root.dataset.platform = window.api?.app.platform ?? 'web'
  return window.api?.app.onFullscreen((full) => {
    if (full) root.dataset.fullscreen = ''
    else delete root.dataset.fullscreen
  }) ?? ((): void => undefined)
}
