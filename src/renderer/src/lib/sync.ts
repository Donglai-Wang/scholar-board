import { clearData, setKV } from './db'
import { seedDemo } from './demo'
import { applyCanvasSync } from './canvas'
import { AiError } from './ai'
import { getKV } from './db'

export async function syncCanvas(): Promise<{ courses: number; tasks: number }> {
  const r = await window.api.canvas.sync()
  if (!r.ok) throw new AiError(r.error, r.message)
  // Leaving demo mode: drop all fictional data first.
  if ((await getKV('mode', '')) === 'demo') await clearData(true)
  const res = await applyCanvasSync(r.data)
  await setKV('mode', 'canvas')
  await setKV('onboarded', true)
  return res
}

export async function startDemo(): Promise<void> {
  await seedDemo()
}

export async function startBlank(): Promise<void> {
  await clearData(true)
  await setKV('mode', 'manual')
  await setKV('onboarded', true)
}
