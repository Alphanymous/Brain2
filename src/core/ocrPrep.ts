/**
 * Makes a photo or screenshot easier for Tesseract to read: stretch contrast, enlarge small captures,
 * and rotate a tilted page back toward horizontal. All of this stays on the device.
 */

export interface PixelBuffer {
  width: number
  height: number
  data: Uint8ClampedArray
}

function blank(width: number, height: number, fill = 255): PixelBuffer {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = fill
    data[i * 4 + 1] = fill
    data[i * 4 + 2] = fill
    data[i * 4 + 3] = 255
  }
  return { width, height, data }
}

function luma(buf: PixelBuffer, x: number, y: number): number {
  if (x < 0 || y < 0 || x >= buf.width || y >= buf.height) return 255
  return buf.data[(y * buf.width + x) * 4]
}

function setGray(buf: PixelBuffer, x: number, y: number, value: number) {
  const i = (y * buf.width + x) * 4
  buf.data[i] = value
  buf.data[i + 1] = value
  buf.data[i + 2] = value
  buf.data[i + 3] = 255
}

function toGray(buf: PixelBuffer): PixelBuffer {
  const out = { width: buf.width, height: buf.height, data: new Uint8ClampedArray(buf.data) }
  for (let i = 0; i < buf.width * buf.height; i++) {
    const r = buf.data[i * 4]
    const g = buf.data[i * 4 + 1]
    const b = buf.data[i * 4 + 2]
    const y = Math.round(0.299 * r + 0.587 * g + 0.114 * b)
    out.data[i * 4] = y
    out.data[i * 4 + 1] = y
    out.data[i * 4 + 2] = y
  }
  return out
}

/** Stretch a dull gray range so ink goes toward black and paper toward white. */
export function contrastStretch(buf: PixelBuffer): PixelBuffer {
  const src = toGray(buf)
  const n = src.width * src.height
  const hist = new Array<number>(256).fill(0)
  for (let i = 0; i < n; i++) hist[src.data[i * 4]]++
  const loCount = n * 0.02
  const hiCount = n * 0.98
  let acc = 0
  let lo = 0
  let hi = 255
  for (let v = 0; v < 256; v++) {
    acc += hist[v]
    if (lo === 0 && acc >= loCount) lo = v
    if (acc >= hiCount) {
      hi = v
      break
    }
  }
  if (hi <= lo) return src
  const scale = 255 / (hi - lo)
  const out = { width: src.width, height: src.height, data: new Uint8ClampedArray(src.data) }
  for (let i = 0; i < n; i++) {
    const v = Math.max(0, Math.min(255, Math.round((src.data[i * 4] - lo) * scale)))
    out.data[i * 4] = v
    out.data[i * 4 + 1] = v
    out.data[i * 4 + 2] = v
  }
  return out
}

function scaleNearest(buf: PixelBuffer, width: number, height: number): PixelBuffer {
  const out = blank(width, height)
  for (let y = 0; y < height; y++) {
    const sy = Math.min(buf.height - 1, Math.floor((y * buf.height) / height))
    for (let x = 0; x < width; x++) {
      const sx = Math.min(buf.width - 1, Math.floor((x * buf.width) / width))
      setGray(out, x, y, luma(buf, sx, sy))
    }
  }
  return out
}

/** Enlarge a small screenshot so letters occupy more pixels. Large photos are left alone. */
export function upscaleIfSmall(buf: PixelBuffer, minWidth = 800): PixelBuffer {
  if (buf.width >= minWidth) return buf
  const scale = minWidth / buf.width
  return scaleNearest(buf, Math.round(buf.width * scale), Math.round(buf.height * scale))
}

function rotate(buf: PixelBuffer, deg: number): PixelBuffer {
  if (!deg) return buf
  const rad = (deg * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  const cx = (buf.width - 1) / 2
  const cy = (buf.height - 1) / 2
  const out = blank(buf.width, buf.height, 255)
  for (let y = 0; y < buf.height; y++) {
    for (let x = 0; x < buf.width; x++) {
      const dx = x - cx
      const dy = y - cy
      const sx = Math.round(cx + dx * cos + dy * sin)
      const sy = Math.round(cy - dx * sin + dy * cos)
      setGray(out, x, y, luma(buf, sx, sy))
    }
  }
  return out
}

function rowInkVariance(buf: PixelBuffer): number {
  const sums = new Array<number>(buf.height).fill(0)
  for (let y = 0; y < buf.height; y++) {
    let n = 0
    for (let x = 0; x < buf.width; x++) if (luma(buf, x, y) < 128) n++
    sums[y] = n
  }
  const mean = sums.reduce((a, b) => a + b, 0) / sums.length
  return sums.reduce((s, v) => s + (v - mean) ** 2, 0) / sums.length
}

/** Rotate a tilted page so lines of text sit closer to horizontal. */
export function deskew(buf: PixelBuffer, maxDeg = 12): PixelBuffer {
  const probe = buf.width > 64 ? scaleNearest(buf, 64, Math.max(1, Math.round((buf.height * 64) / buf.width))) : buf
  let best = 0
  let bestVar = -1
  for (let deg = -maxDeg; deg <= maxDeg; deg += 1) {
    const v = rowInkVariance(rotate(probe, deg))
    if (v > bestVar) {
      bestVar = v
      best = deg
    }
  }
  if (Math.abs(best) < 1) return buf
  return rotate(buf, best)
}

export function prepareOcrPixels(buf: PixelBuffer): PixelBuffer {
  return deskew(upscaleIfSmall(contrastStretch(buf)))
}

async function blobToPixels(image: Blob): Promise<PixelBuffer | null> {
  try {
    if (typeof createImageBitmap !== 'function') return null
    const bmp = await createImageBitmap(image)
    const canvas = typeof OffscreenCanvas === 'function'
      ? new OffscreenCanvas(bmp.width, bmp.height)
      : typeof document !== 'undefined'
        ? document.createElement('canvas')
        : null
    if (!canvas) {
      bmp.close()
      return null
    }
    canvas.width = bmp.width
    canvas.height = bmp.height
    const ctx = canvas.getContext('2d')
    if (!ctx || typeof (ctx as CanvasRenderingContext2D).getImageData !== 'function') {
      bmp.close()
      return null
    }
    ctx.drawImage(bmp, 0, 0)
    bmp.close()
    const img = (ctx as CanvasRenderingContext2D).getImageData(0, 0, canvas.width, canvas.height)
    return { width: img.width, height: img.height, data: img.data }
  } catch {
    return null
  }
}

async function pixelsToBlob(buf: PixelBuffer): Promise<Blob | null> {
  try {
    const canvas = typeof OffscreenCanvas === 'function'
      ? new OffscreenCanvas(buf.width, buf.height)
      : typeof document !== 'undefined'
        ? document.createElement('canvas')
        : null
    if (!canvas) return null
    canvas.width = buf.width
    canvas.height = buf.height
    const ctx = canvas.getContext('2d')
    if (!ctx || typeof (ctx as CanvasRenderingContext2D).putImageData !== 'function') return null
    const img = new ImageData(new Uint8ClampedArray(buf.data), buf.width, buf.height)
    ;(ctx as CanvasRenderingContext2D).putImageData(img, 0, 0)
    if ('convertToBlob' in canvas && typeof canvas.convertToBlob === 'function') {
      return canvas.convertToBlob({ type: 'image/png' })
    }
    return await new Promise((resolve) => (canvas as HTMLCanvasElement).toBlob(resolve, 'image/png'))
  } catch {
    return null
  }
}

/** Prep an image for Tesseract. If the environment has no canvas, the original bytes are used. */
export async function prepareOcrImage(image: Blob): Promise<Blob> {
  const pixels = await blobToPixels(image)
  if (!pixels) return image
  const prepared = prepareOcrPixels(pixels)
  return (await pixelsToBlob(prepared)) ?? image
}
