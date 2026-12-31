import { describe, expect, it } from 'vitest'
import { contrastStretch, deskew, upscaleIfSmall, type PixelBuffer } from './ocrPrep'

function gray(width: number, height: number, fill = 255): PixelBuffer {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = fill
    data[i * 4 + 1] = fill
    data[i * 4 + 2] = fill
    data[i * 4 + 3] = 255
  }
  return { width, height, data }
}

function setPixel(buf: PixelBuffer, x: number, y: number, value: number) {
  const i = (y * buf.width + x) * 4
  buf.data[i] = value
  buf.data[i + 1] = value
  buf.data[i + 2] = value
  buf.data[i + 3] = 255
}

function luma(buf: PixelBuffer, x: number, y: number) {
  return buf.data[(y * buf.width + x) * 4]
}

describe('contrastStretch', () => {
  it('spreads a dull gray range toward black and white', () => {
    const buf = gray(4, 1, 80)
    setPixel(buf, 0, 0, 60)
    setPixel(buf, 1, 0, 80)
    setPixel(buf, 2, 0, 100)
    setPixel(buf, 3, 0, 120)
    const out = contrastStretch(buf)
    expect(luma(out, 0, 0)).toBeLessThan(luma(out, 3, 0))
    expect(luma(out, 0, 0)).toBeLessThan(40)
    expect(luma(out, 3, 0)).toBeGreaterThan(200)
  })
})

describe('upscaleIfSmall', () => {
  it('enlarges a small screenshot so letters occupy more pixels', () => {
    const out = upscaleIfSmall(gray(200, 80), 800)
    expect(out.width).toBeGreaterThanOrEqual(800)
    expect(out.height).toBeGreaterThan(80)
  })

  it('leaves a large photo alone', () => {
    const src = gray(1200, 800)
    const out = upscaleIfSmall(src, 800)
    expect(out.width).toBe(1200)
    expect(out.height).toBe(800)
  })
})

describe('deskew', () => {
  it('rotates a tilted dark bar back toward horizontal', () => {
    // A 3-pixel-wide bar across a 48x48 page, drawn at about +8°.
    const src = gray(48, 48, 255)
    for (let x = 4; x < 44; x++) {
      const y = Math.round(20 + (x - 24) * Math.tan((8 * Math.PI) / 180))
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy
        if (yy >= 0 && yy < 48) setPixel(src, x, yy, 0)
      }
    }
    const out = deskew(src, 12)
    const rowInk = (buf: PixelBuffer, y: number) => {
      let n = 0
      for (let x = 0; x < buf.width; x++) if (luma(buf, x, y) < 80) n++
      return n
    }
    let bestSrc = 0
    let bestOut = 0
    for (let y = 0; y < 48; y++) {
      bestSrc = Math.max(bestSrc, rowInk(src, y))
      bestOut = Math.max(bestOut, rowInk(out, y))
    }
    expect(bestOut).toBeGreaterThan(bestSrc)
  })
})
