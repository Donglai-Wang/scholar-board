// Client-side image handling for photo import: orientation, downscaling, cropping figures.

export async function loadBitmap(file: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch (e) {
    // iPhone photos are often HEIC, which Chromium can't decode; on macOS the system decoder converts them.
    const name = file instanceof File ? file.name : ''
    const ext = /\.(heic|heif)$/i.exec(name)?.[1] ?? (/heic|heif/i.exec(file.type)?.[0] ?? '')
    if (!ext) throw e
    const jpeg = await window.api.image.toJpeg(new Uint8Array(await file.arrayBuffer()), ext.toLowerCase())
    if (!jpeg) throw e
    return createImageBitmap(new Blob([new Uint8Array(jpeg)], { type: 'image/jpeg' }), { imageOrientation: 'from-image' })
  }
}

/** Draws the bitmap rotated by `quarterTurns` × 90° clockwise, scaled so the long edge ≤ maxSide. */
export function renderRotated(bmp: ImageBitmap, quarterTurns: number, maxSide = 1600): HTMLCanvasElement {
  const turns = ((quarterTurns % 4) + 4) % 4
  const swap = turns % 2 === 1
  const srcW = swap ? bmp.height : bmp.width
  const srcH = swap ? bmp.width : bmp.height
  const scale = Math.min(1, maxSide / Math.max(srcW, srcH))
  const w = Math.round(srcW * scale)
  const h = Math.round(srcH * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.translate(w / 2, h / 2)
  ctx.rotate((turns * Math.PI) / 2)
  const dw = (swap ? h : w)
  const dh = (swap ? w : h)
  ctx.drawImage(bmp, -dw / 2, -dh / 2, dw, dh)
  return canvas
}

export function toBlob(canvas: HTMLCanvasElement, quality = 0.85): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode failed'))), 'image/jpeg', quality)
  )
}

/** Crops a 0–1000 normalized box with a margin of `pad` (fraction of the image) on each side. */
export function cropNormalized(
  canvas: HTMLCanvasElement,
  box: [number, number, number, number],
  pad = 0.03
): HTMLCanvasElement | null {
  const [x1, y1, x2, y2] = box.map((v) => Math.max(0, Math.min(1000, v)) / 1000)
  if (x2 - x1 < 0.03 || y2 - y1 < 0.03) return null
  const W = canvas.width
  const H = canvas.height
  const left = Math.max(0, Math.floor((x1 - pad) * W))
  const top = Math.max(0, Math.floor((y1 - pad) * H))
  const right = Math.min(W, Math.ceil((x2 + pad) * W))
  const bottom = Math.min(H, Math.ceil((y2 + pad) * H))
  const out = document.createElement('canvas')
  out.width = right - left
  out.height = bottom - top
  out.getContext('2d')!.drawImage(canvas, left, top, out.width, out.height, 0, 0, out.width, out.height)
  return out
}

export async function saveAsset(blob: Blob, ext = 'jpg'): Promise<string> {
  return window.api.assets.save(new Uint8Array(await blob.arrayBuffer()), ext)
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })
}
