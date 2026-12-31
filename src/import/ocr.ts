import { layoutOcr, type OcrWord } from '../core/ocrLayout'
import { prepareOcrImage } from '../core/ocrPrep'

/** English plus Spanish: Ber is in Madrid; accents and common words need both models. */
export const OCR_LANG = 'eng+spa'

type RecognizeFn = (image: Blob) => Promise<string>

/**
 * Reads the text out of an image as Markdown, fully offline: the engine and language data ship inside the app
 * (public/ocr). Tesseract's own text output reads straight across the page and mixes columns together, so we
 * take its word positions and rebuild columns, paragraphs, headings, lists and simple tables (core/ocrLayout).
 */
export async function recognizeImage(image: Blob): Promise<string> {
  const [text] = await recognizeImages([image])
  return text ?? ''
}

/** Same engine as recognizeImage, reused across several images (scanned PDF pages). */
export async function recognizeImages(images: Blob[]): Promise<string[]> {
  if (!images.length) return []
  return withOcrWorker(async (recognize) => {
    const out: string[] = []
    for (const image of images) out.push(await recognize(image))
    return out
  })
}

export async function withOcrWorker<T>(fn: (recognize: RecognizeFn) => Promise<T>): Promise<T> {
  const { createWorker, PSM } = await import('tesseract.js')
  const base = new URL('ocr/', document.baseURI).href
  const worker = await createWorker(OCR_LANG, 1, {
    workerPath: `${base}worker.min.js`,
    corePath: base,
    langPath: `${base}lang`,
    // The language data ships unzipped (Android strips .gz assets).
    gzip: false,
    // Load the worker straight from our own origin instead of wrapping it in a blob.
    workerBlobURL: false,
    logger: () => {},
  })
  try {
    // Sparse mode finds every piece of text (sidebars, labels) without guessing a layout; we build the layout.
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT })
    const recognize: RecognizeFn = async (image) => {
      const prepared = await prepareOcrImage(image)
      const { data } = await worker.recognize(prepared, {}, { text: true, blocks: true })
      const words: OcrWord[] = (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words)))
      return words.length ? layoutOcr(words) : data.text.trim()
    }
    return await fn(recognize)
  } finally {
    await worker.terminate()
  }
}
