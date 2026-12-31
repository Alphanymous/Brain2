import { describe, expect, it } from 'vitest'
import { href, parseHash } from './router'

describe('daily route', () => {
  it('round-trips with and without a date', () => {
    expect(parseHash(href({ name: 'daily', date: '2026-12-06' }))).toEqual({ name: 'daily', date: '2026-12-06' })
    expect(parseHash(href({ name: 'daily' }))).toEqual({ name: 'daily', date: undefined })
  })
})

describe('library shelf route', () => {
  it('round-trips a shelf filter', () => {
    expect(parseHash(href({ name: 'library', shelf: 'pictures' }))).toEqual({
      name: 'library',
      folder: undefined,
      type: undefined,
      tag: undefined,
      c: undefined,
      shelf: 'pictures',
    })
  })
})
