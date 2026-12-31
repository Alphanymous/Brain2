import { describe, expect, it } from 'vitest'
import { layoutOcr, type OcrWord } from './ocrLayout'
import twoColumn from './__fixtures__/ocr-two-column.json'
import doc from './__fixtures__/ocr-document.json'

// Fixtures are real Tesseract (sparse mode) output for test screenshots: an article with a sidebar,
// and a single-column document with a heading, two paragraphs and a numbered list.

const w = (text: string, x0: number, y0: number, x1: number, y1: number, confidence = 95): OcrWord => ({ text, confidence, bbox: { x0, y0, x1, y1 } })

describe('layoutOcr on a two-column screenshot', () => {
  const md = layoutOcr(twoColumn as OcrWord[])

  it('reads the article column before the sidebar instead of interleaving them', () => {
    expect(md).toContain('which makes recall harder and therefore stronger.')
    expect(md).not.toMatch(/stronger\.\s*Active recall/)
    expect(md).not.toMatch(/week\.\s*Interleaving/)
    expect(md.indexOf('Double the gap')).toBeLessThan(md.indexOf('Related'))
  })

  it('joins wrapped lines into one paragraph and separates paragraphs', () => {
    expect(md).toContain('Each review comes just before you would forget')
    expect(md).toMatch(/stronger\.\n\nCramming feels productive/)
  })

  it('marks headings by text size', () => {
    expect(md).toMatch(/^# Spaced repetition beats cramming$/m)
    expect(md).toMatch(/^## How to start$/m)
  })

  it('turns bullet glyphs into a Markdown list', () => {
    expect(md).toMatch(/^- Write one question per idea\.\n- Review new cards the next day\.\n- Double the gap after every correct answer\.$/m)
    expect(md).not.toMatch(/[«+] (Write|Review|Double)/)
  })

  it('keeps sidebar items as separate lines', () => {
    expect(md).toMatch(/Related\n\nThe forgetting curve\n\nActive recall\n\nInterleaving practice/)
  })
})

describe('layoutOcr on a single-column document', () => {
  const md = layoutOcr(doc as OcrWord[])

  it('keeps the heading, both paragraphs and the numbered list in order', () => {
    expect(md).toMatch(/^#{1,2} Meeting notes$/m)
    expect(md).toMatch(/real users first\. Marketing wil{1,2} prepare the announcement in the meantime\.\n\nOpen questions remain/)
    expect(md).toMatch(/^1\. Finish the onboarding prototype.\n2\. Book five user interviews\.\n3\. Draft the pricing page\.$/m)
  })
})

describe('layoutOcr details', () => {
  it('does not glue short stacked lines into one paragraph', () => {
    const md = layoutOcr([
      w('How', 0, 0, 30, 12), w('to', 35, 0, 55, 12), w('pair', 60, 0, 100, 12),
      w('Open', 0, 20, 40, 32), w('Mindvault', 45, 20, 130, 32),
      w('Scan', 0, 40, 40, 52), w('the', 45, 40, 70, 52), w('code', 75, 40, 115, 52),
    ])
    expect(md).not.toMatch(/pair Open/)
    expect(md).toMatch(/How to pair/)
    expect(md).toMatch(/Open Mindvault/)
    expect(md.split('\n').filter(Boolean).length).toBeGreaterThanOrEqual(3)
  })

  it('joins a word split by a hyphen at the end of a line', () => {
    const md = layoutOcr([w('This', 0, 0, 40, 12), w('exam-', 45, 0, 90, 12), w('ple', 0, 18, 25, 30), w('works.', 30, 18, 80, 30)])
    expect(md).toBe('This example works.')
  })

  it('joins a hyphenated Spanish word across lines', () => {
    const md = layoutOcr([
      w('La', 0, 0, 20, 12),
      w('informa-', 25, 0, 90, 12),
      w('ción', 0, 18, 35, 30),
      w('llegó.', 40, 18, 90, 30),
    ])
    expect(md).toBe('La información llegó.')
  })

  it('drops low-confidence noise that is not a bullet', () => {
    const md = layoutOcr([w('~j', 0, 0, 10, 12, 20), w('Hello', 20, 0, 60, 12), w('world', 65, 0, 110, 12)])
    expect(md).toBe('Hello world')
  })

  it('keeps slightly uncertain words that are still letters', () => {
    const md = layoutOcr([w('Hello', 0, 0, 40, 12), w('mañana', 45, 0, 110, 12, 40)])
    expect(md).toBe('Hello mañana')
  })

  it('escapes text that would otherwise turn into Markdown', () => {
    const md = layoutOcr([w('#1', 0, 0, 20, 12), w('priority', 25, 0, 90, 12)])
    expect(md).toBe('\\#1 priority')
  })

  it('returns an empty string when nothing was read', () => {
    expect(layoutOcr([])).toBe('')
  })

  it('renders aligned columns as a Markdown table', () => {
    const md = layoutOcr([
      w('Name', 0, 0, 40, 12), w('Qty', 100, 0, 130, 12), w('City', 180, 0, 220, 12),
      w('Milk', 0, 20, 40, 32), w('2', 100, 20, 115, 32), w('Madrid', 180, 20, 230, 32),
      w('Eggs', 0, 40, 40, 52), w('12', 100, 40, 125, 52), w('Porto', 180, 40, 220, 52),
    ])
    expect(md).toMatch(/^\| Name \| Qty \| City \|$/m)
    expect(md).toMatch(/^\| --- \| --- \| --- \|$/m)
    expect(md).toMatch(/^\| Milk \| 2 \| Madrid \|$/m)
    expect(md).toMatch(/^\| Eggs \| 12 \| Porto \|$/m)
  })

  it('keeps a full-width headline above both columns instead of splitting it', () => {
    const md = layoutOcr([
      w('SPACED', 0, 0, 90, 28),
      w('REPETITION', 150, 0, 280, 28),
      w('Left', 0, 40, 40, 52),
      w('column', 45, 40, 95, 52),
      w('Right', 160, 40, 210, 52),
      w('aside', 215, 40, 265, 52),
    ])
    expect(md).toMatch(/SPACED REPETITION/)
    expect(md.indexOf('SPACED REPETITION')).toBeLessThan(md.indexOf('Left'))
    expect(md.indexOf('Left')).toBeLessThan(md.indexOf('Right'))
  })
})
