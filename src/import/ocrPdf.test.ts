import { describe, expect, it } from 'vitest'
import { shouldOcrPdfText } from './ocrPdf'

describe('shouldOcrPdfText', () => {
  it('OCRs a scanned PDF whose text layer is empty', () => {
    expect(shouldOcrPdfText('')).toBe(true)
    expect(shouldOcrPdfText('   \n\n')).toBe(true)
  })

  it('OCRs a page that only has a few garbage characters from the text layer', () => {
    expect(shouldOcrPdfText('1\n2')).toBe(true)
  })

  it('leaves a selectable PDF alone', () => {
    expect(shouldOcrPdfText('Meeting notes from Tuesday about the onboarding prototype.')).toBe(false)
  })
})
