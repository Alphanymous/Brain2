import { describe, expect, it } from 'vitest'
import { OCR_LANG } from './ocr'

describe('OCR language data', () => {
  it('loads English and Spanish together', () => {
    expect(OCR_LANG).toBe('eng+spa')
  })
})
