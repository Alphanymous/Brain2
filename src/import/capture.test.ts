import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { imageIds } from '../core/images'
import type { NewItemInput } from '../data/store'

const { createItem, recognizeImage, saveImage, extractPdf, ocrPdfPages } = vi.hoisted(() => ({
  createItem: vi.fn(),
  recognizeImage: vi.fn(),
  saveImage: vi.fn(),
  extractPdf: vi.fn(),
  ocrPdfPages: vi.fn(),
}))

// In Chromium a picked File only points at the file on disk (or a phone's content:// URI). IndexedDB copies it
// when the record is written and fails with "Failed to write blobs (InvalidBlob)" if the file no longer matches
// what was picked, so storage must only ever see an in-memory copy.
vi.mock('../data/store', () => ({
  createItem: (input: NewItemInput) => {
    createItem(input)
    if (input.blob instanceof File) return Promise.reject(new Error('Failed to write blobs (InvalidBlob)'))
    return Promise.resolve({ id: 'saved', title: input.title, content: input.content, type: input.type ?? 'note' })
  },
  saveImage: (file: Blob) => saveImage(file),
}))
vi.mock('./ocr', () => ({ recognizeImage }))
vi.mock('./pdf', () => ({ extractPdf }))
vi.mock('./ocrPdf', () => ({ ocrPdfPages, shouldOcrPdfText: (text: string) => text.replace(/\s+/g, '').length < 40 }))
vi.mock('../data/errorLog', () => ({ logError: vi.fn() }))

const { captureImageWithOCR, captureFiles, captureFile, captureText } = await import('./capture')

const PNG = [137, 80, 78, 71, 13, 10, 26, 10]
const picked = () => new File([new Uint8Array(PNG)], 'IMG_0042.png', { type: 'image/png' })
const bytesOf = async (blob: Blob) => [...new Uint8Array(await blob.arrayBuffer())]
const storedBlob = () => (createItem.mock.calls.at(-1)?.[0] as NewItemInput).blob as Blob

describe('captureImageWithOCR', () => {
  beforeEach(() => {
    createItem.mockClear()
    recognizeImage.mockReset()
    saveImage.mockReset()
  })

  it('saves the text and an in-memory copy of the picked image', async () => {
    recognizeImage.mockResolvedValue('Hello from the photo')

    const result = await captureImageWithOCR(picked(), 'Screenshot')

    expect(result.error).toBeUndefined()
    expect(result.item?.content).toContain('Hello from the photo')
    expect(storedBlob()).not.toBeInstanceOf(File)
    expect(await bytesOf(storedBlob())).toEqual(PNG)
    expect(storedBlob().type).toBe('image/png')
  })

  it('reads the text from the same in-memory copy it stores', async () => {
    recognizeImage.mockResolvedValue('text')

    await captureImageWithOCR(picked())

    expect(recognizeImage.mock.calls[0][0]).toBe(storedBlob())
  })

  it('still saves the image (as a copy) when no text is found', async () => {
    recognizeImage.mockResolvedValue('')

    const result = await captureImageWithOCR(picked())

    expect(result.item).toBeDefined()
    expect(result.warning).toMatch(/No text found/)
    expect(storedBlob()).not.toBeInstanceOf(File)
  })

  it('still saves the image (as a copy) when reading text fails', async () => {
    recognizeImage.mockRejectedValue(new Error('engine crashed'))

    const result = await captureImageWithOCR(picked())

    expect(result.item).toBeDefined()
    expect(result.warning).toMatch(/engine crashed/)
    expect(storedBlob()).not.toBeInstanceOf(File)
  })

  it('says the image could not be read, and saves nothing, when the file is gone', async () => {
    const gone = picked()
    Object.defineProperty(gone, 'arrayBuffer', {
      value: () => Promise.reject(new DOMException('A requested file could not be read.', 'NotReadableError')),
    })

    const result = await captureImageWithOCR(gone)

    expect(result.item).toBeUndefined()
    expect(result.error).toBe('Could not read IMG_0042.png (NotReadableError: A requested file could not be read.). Pick it again.')
    expect(recognizeImage).not.toHaveBeenCalled()
    expect(createItem).not.toHaveBeenCalled()
  })

  it('formats OCR text into structured Markdown before saving', async () => {
    recognizeImage.mockResolvedValue(
      'How to pair the phone\nOpen Mindvault on the computer\nOpen Settings then Sync\nScan the QR code',
    )

    const result = await captureImageWithOCR(picked())

    expect(result.item?.content).toContain('# How to pair the phone')
    expect(result.item?.content).toContain('1. Open Mindvault on the computer')
    expect(result.item?.content).toContain('2. Open Settings then Sync')
    expect(result.item?.content).toContain('3. Scan the QR code')
    expect(result.item?.content).toContain('*Text read from an image (OCR)*')
  })

  it('titles the note from the first heading instead of Screenshot or the file name', async () => {
    recognizeImage.mockResolvedValue('# Meeting notes\n\nWe agreed on the budget.')

    const result = await captureImageWithOCR(picked(), 'Screenshot')

    expect(createItem.mock.calls.at(-1)?.[0].title).toBe('Meeting notes')
    expect(result.item?.title).toBe('Meeting notes')
  })
})

describe('captureText paste of the same URL', () => {
  beforeEach(() => {
    createItem.mockClear()
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
  })
  afterEach(() => vi.unstubAllGlobals())

  it('saves one web clip when the clipboard holds the same URL two or three times', async () => {
    const url = 'https://www.instagram.com/p/AbCdEfGhIjK/'
    const result = await captureText(`${url}\n${url}\n${url}`)

    expect(result.error).toBeUndefined()
    expect(createItem).toHaveBeenCalledTimes(1)
    expect(createItem.mock.calls[0][0].url).toBe(url)
    expect(createItem.mock.calls[0][0].type).toBe('web')
  })
})

describe('captureFiles', () => {
  beforeEach(() => {
    createItem.mockClear()
    saveImage.mockReset()
    recognizeImage.mockReset()
    extractPdf.mockReset()
    ocrPdfPages.mockReset()
    let n = 0
    saveImage.mockImplementation(async () => `img${String(++n).padStart(4, '0')}`)
  })

  it('saves several pictures as one carousel note, not one note each', async () => {
    const results = await captureFiles([picked(), picked(), picked()])
    expect(results).toHaveLength(1)
    expect(results[0].error).toBeUndefined()
    expect(createItem).toHaveBeenCalledTimes(1)
    const input = createItem.mock.calls[0][0] as NewItemInput
    expect(input.type).toBe('note')
    expect(imageIds(input.content)).toEqual(['img0001', 'img0002', 'img0003'])
    expect(input.title).toMatch(/3 pictures/)
  })

  it('puts a caption on the carousel instead of saving a second note', async () => {
    const results = await captureFiles([picked(), picked()], { text: 'Trip to Lisbon', title: 'Album' })
    expect(results).toHaveLength(1)
    const input = createItem.mock.calls[0][0] as NewItemInput
    expect(input.title).toBe('Album')
    expect(input.content).toContain('Trip to Lisbon')
    expect(imageIds(input.content)).toHaveLength(2)
  })

  it('reads text from a single dropped image instead of saving it as a picture-only note', async () => {
    recognizeImage.mockResolvedValue('Shopping list\nmilk\neggs\nolive oil')

    const results = await captureFiles([picked()])

    expect(results).toHaveLength(1)
    expect(recognizeImage).toHaveBeenCalled()
    const input = createItem.mock.calls[0][0] as NewItemInput
    expect(input.title).toBe('Shopping list')
    expect(input.content).toContain('- milk')
    expect(input.content).toContain('*Text read from an image (OCR)*')
    expect(saveImage).not.toHaveBeenCalled()
  })

  it('keeps a single image as a picture note when the user already wrote a caption', async () => {
    await captureFiles([picked()], { text: 'Trip photos' })
    expect(recognizeImage).not.toHaveBeenCalled()
    const input = createItem.mock.calls[0][0] as NewItemInput
    expect(imageIds(input.content)).toEqual(['img0001'])
    expect(input.content).toContain('Trip photos')
  })

  it('does not OCR a carousel of several pictures', async () => {
    await captureFiles([picked(), picked(), picked()])
    expect(recognizeImage).not.toHaveBeenCalled()
  })

  it('keeps mixed shares as a carousel plus the other files', async () => {
    const notes = new File(['shopping list'], 'notes.txt', { type: 'text/plain' })
    const results = await captureFiles([picked(), picked(), notes])
    expect(results.filter((r) => r.item)).toHaveLength(2)
    const saved = createItem.mock.calls.map((c) => c[0] as NewItemInput)
    expect(saved.some((n) => imageIds(n.content).length === 2)).toBe(true)
    expect(saved.some((n) => n.fileName === 'notes.txt')).toBe(true)
  })
})

describe('captureFile scanned PDF', () => {
  beforeEach(() => {
    createItem.mockClear()
    extractPdf.mockReset()
    ocrPdfPages.mockReset()
    recognizeImage.mockReset()
  })

  it('OCRs pages when the PDF has no selectable text', async () => {
    extractPdf.mockResolvedValue({ text: '', pages: 1 })
    ocrPdfPages.mockResolvedValue('# Scanned minutes\n\nAction: send the agenda.')
    const pdf = new File([new Uint8Array([37, 80, 68, 70])], 'scan.pdf', { type: 'application/pdf' })

    const result = await captureFile(pdf)

    expect(ocrPdfPages).toHaveBeenCalled()
    expect(result.item?.content).toContain('# Scanned minutes')
    expect(result.warning).toMatch(/read from the pages/i)
  })

  it('does not OCR a PDF that already has a text layer', async () => {
    extractPdf.mockResolvedValue({ text: 'A full page of selectable meeting notes about onboarding.', title: 'Notes', pages: 1 })
    const pdf = new File([new Uint8Array([37, 80, 68, 70])], 'notes.pdf', { type: 'application/pdf' })

    const result = await captureFile(pdf)

    expect(ocrPdfPages).not.toHaveBeenCalled()
    expect(result.item?.content).toContain('selectable meeting notes')
    expect(result.warning).toBeUndefined()
  })
})

