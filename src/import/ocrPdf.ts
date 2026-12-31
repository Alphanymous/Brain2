import type { PDFPageProxy } from 'pdfjs-dist'
import { recognizeImages } from './ocr'
import { pdfjs } from './pdf'

/** A text layer this short is almost certainly a scanned page, not a selectable document. */
export const MIN_PDF_TEXT_CHARS = 40
/** Cap so a 200-page scan does not lock the Capture dialog for minutes. */
export const MAX_OCR_PAGES = 8

export function shouldOcrPdfText(text: string): boolean {
  return text.replace(/\s+/g, '').length < MIN_PDF_TEXT_CHARS
}

async function renderPage(page: PDFPageProxy): Promise<Blob> {
  const viewport = page.getViewport({ scale: 2 })
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(viewport.width)
  canvas.height = Math.ceil(viewport.height)
  if (!canvas.getContext('2d')) throw new Error('Could not draw the PDF page.')
  await page.render({ canvas, viewport }).promise
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('Could not draw the PDF page.')
  return blob
}

/** Render each page and run the same image OCR used for screenshots. */
export async function ocrPdfPages(data: ArrayBuffer): Promise<string> {
  const task = pdfjs.getDocument({ data: new Uint8Array(data.slice(0)) })
  const doc = await task.promise
  try {
    const n = Math.min(doc.numPages, MAX_OCR_PAGES)
    const images: Blob[] = []
    for (let p = 1; p <= n; p++) {
      const page = await doc.getPage(p)
      images.push(await renderPage(page))
      page.cleanup()
    }
    const texts = await recognizeImages(images)
    return texts
      .map((t, i) => {
        const body = t.trim()
        if (!body) return ''
        return n > 1 ? `## Page ${i + 1}\n\n${body}` : body
      })
      .filter(Boolean)
      .join('\n\n')
  } finally {
    await task.destroy()
  }
}
