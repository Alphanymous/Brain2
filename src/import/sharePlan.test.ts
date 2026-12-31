import { beforeEach, describe, expect, it } from 'vitest'
import { claimShareImport, classifyShareFiles, planShare, planShareBatch, resetShareImportClaims } from './sharePlan'

const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64')
const pdf = { name: 'Report Q3.pdf', mime: 'application/pdf', b64: 'JVBERi0=' }
const ig = 'https://www.instagram.com/p/AbCdEfGhIjK/'
const slide = (bytes: string, name = 'image.jpg') => ({ name, mime: 'image/jpeg', b64: bytes })

describe('planShare', () => {
  it('saves plain text or a link as a note when no file is shared', () => {
    expect(planShare({ text: 'https://example.com' }).note).toEqual({ text: 'https://example.com', title: undefined })
    expect(planShare({ subject: 'Only a subject' }).note?.title).toBe('Only a subject')
    expect(planShare({}).note).toBeUndefined()
  })

  it('does not make a note from the subject when a file is shared', () => {
    expect(planShare({ subject: 'Report Q3.pdf', files: [pdf] })).toEqual({ files: [pdf] })
  })

  it('drops text that is only the file name, with or without extension', () => {
    expect(planShare({ text: 'Report Q3.pdf', files: [pdf] }).note).toBeUndefined()
    expect(planShare({ text: '  report q3 ', files: [pdf] }).note).toBeUndefined()
  })

  it('drops text that repeats the subject', () => {
    expect(planShare({ text: 'Weekly', subject: 'Weekly', files: [pdf] }).note).toBeUndefined()
  })

  it('drops a bare link sent along with the file', () => {
    expect(planShare({ text: 'https://drive.google.com/file/d/abc/view', files: [pdf] }).note).toBeUndefined()
  })

  it('drops text that is the content of a shared text file', () => {
    const body = '# Groceries\n\n- milk\n- eggs\n'
    const md = { name: 'groceries.md', mime: 'text/markdown', b64: b64(body) }
    expect(planShare({ text: body.trim(), files: [md] }).note).toBeUndefined()
    const txt = { name: 'notes', mime: 'text/plain', b64: b64('a  b\r\nc') }
    expect(planShare({ text: 'a b c', files: [txt] }).note).toBeUndefined()
  })

  it('keeps a real caption that adds something to the file', () => {
    const p = planShare({ text: 'Read section 4 before Monday', subject: 'Report Q3.pdf', files: [pdf] })
    expect(p.note).toEqual({ text: 'Read section 4 before Monday', title: 'Report Q3.pdf' })
    expect(p.files).toEqual([pdf])
  })

  it('keeps one copy when a carousel share repeats the same file', () => {
    const img = slide('aaa')
    expect(planShare({ files: [img, { ...img }, { ...img }] }).files).toEqual([img])
  })

  it('keeps distinct carousel slides even when they share a file name', () => {
    const a = slide('aaa')
    const b = slide('bbb')
    const c = slide('ccc')
    expect(planShare({ files: [a, b, c] }).files).toEqual([a, b, c])
  })
})

describe('planShareBatch', () => {
  it('collapses the same Instagram link delivered two or three times in one share', () => {
    const payload = { text: ig, subject: 'user on Instagram' }
    const once = planShareBatch([payload, payload, { ...payload }])
    expect(once.notes).toEqual([{ text: ig, title: 'user on Instagram' }])
    expect(once.files).toEqual([])
    expect(once.shortcuts).toEqual([])
  })

  it('treats the same post with tracking params as one link, not three notes', () => {
    const batch = planShareBatch([
      { text: `${ig}?utm_source=ig_web_copy_link` },
      { text: ig },
      { text: `${ig}?igshid=abc` },
    ])
    expect(batch.notes).toHaveLength(1)
  })

  it('drops the repeated post URL and duplicate slides, keeps distinct slides', () => {
    const a = slide('aaa', '1.jpg')
    const b = slide('bbb', '2.jpg')
    const batch = planShareBatch([
      { text: ig, files: [a, a, b] },
      { text: ig, files: [a, b] },
      { text: ig, files: [b] },
    ])
    expect(batch.notes).toEqual([])
    expect(batch.files).toEqual([a, b])
    expect(classifyShareFiles(batch.files).kind).toBe('carousel')
  })

  it('does not merge two different links shared together', () => {
    const batch = planShareBatch([
      { text: 'https://example.com/one' },
      { text: 'https://example.com/two' },
    ])
    expect(batch.notes).toHaveLength(2)
  })

  it('fires a launcher shortcut once even if the plugin queued it twice', () => {
    const batch = planShareBatch([{ shortcut: 'capture' }, { shortcut: 'capture' }, { text: ig }])
    expect(batch.shortcuts).toEqual(['capture'])
    expect(batch.notes).toHaveLength(1)
  })
})

describe('claimShareImport', () => {
  beforeEach(() => resetShareImportClaims())

  it('rejects a second drain of the same share so load + onNewIntent cannot save twice', () => {
    expect(claimShareImport('note:https://example.com/p', 1_000)).toBe(true)
    expect(claimShareImport('note:https://example.com/p', 1_500)).toBe(false)
  })

  it('allows the same link again after the replay window', () => {
    expect(claimShareImport('note:https://example.com/p', 1_000)).toBe(true)
    expect(claimShareImport('note:https://example.com/p', 1_000 + 15_000)).toBe(true)
  })
})

const img = (name: string, mime = 'image/jpeg') => ({ name, mime, b64: 'aaaa' })

describe('classifyShareFiles', () => {
  it('keeps two or more images as a carousel, not separate notes', () => {
    const r = classifyShareFiles([img('a.jpg'), img('b.jpg'), img('c.png', 'image/png')])
    expect(r.kind).toBe('carousel')
    expect(r.images).toHaveLength(3)
    expect(r.others).toEqual([])
  })

  it('detects a single image share', () => {
    const r = classifyShareFiles([img('holiday.webp', 'image/webp')])
    expect(r.kind).toBe('single-image')
    expect(r.images).toHaveLength(1)
    expect(r.others).toEqual([])
  })

  it('detects a mixed share of pictures plus other files', () => {
    const r = classifyShareFiles([img('a.jpg'), img('b.jpg'), pdf])
    expect(r.kind).toBe('mixed')
    expect(r.images.map((f) => f.name)).toEqual(['a.jpg', 'b.jpg'])
    expect(r.others).toEqual([pdf])
  })

  it('treats PDFs and other non-images as ordinary files', () => {
    const zip = { name: 'pack.zip', mime: 'application/zip' }
    expect(classifyShareFiles([pdf, zip]).kind).toBe('files')
    expect(classifyShareFiles([pdf]).kind).toBe('files')
    expect(classifyShareFiles([]).kind).toBe('files')
  })

  it('does not put HEIC photos in a carousel (they cannot be shown)', () => {
    const heic = { name: 'IMG_0001.HEIC', mime: 'image/heic' }
    const r = classifyShareFiles([heic, img('a.jpg')])
    expect(r.kind).toBe('mixed')
    expect(r.images.map((f) => f.name)).toEqual(['a.jpg'])
    expect(r.others.map((f) => f.name)).toEqual(['IMG_0001.HEIC'])
  })
})
