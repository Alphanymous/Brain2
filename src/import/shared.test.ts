import { beforeEach, describe, expect, it } from 'vitest'
import { parseShared, resetShareSearch, soleRepeatedUrl, takeShareSearch } from './shared'

describe('parseShared', () => {
  it('treats a bare link as a web clip', () => {
    expect(parseShared({ text: 'https://example.com/post' })).toEqual({ kind: 'url', url: 'https://example.com/post', title: undefined })
  })
  it('uses the url field first and keeps the title', () => {
    expect(parseShared({ url: 'https://a.com', title: 'Great page', text: 'ignored' })).toEqual({ kind: 'url', url: 'https://a.com', title: 'Great page' })
  })
  it('splits "Headline link" shares into title and url', () => {
    expect(parseShared({ text: 'Why local-first wins https://x.org/essay' })).toEqual({ kind: 'url', url: 'https://x.org/essay', title: 'Why local-first wins' })
  })
  it('keeps long text with an incidental link as a note', () => {
    const text = 'Remember to read this later.\n\nIt matters because of many reasons that go on.\n\nhttps://x.org/a'
    expect(parseShared({ text })).toEqual({ kind: 'text', text, title: undefined })
  })
  it('drops trailing punctuation from a link', () => {
    expect(parseShared({ text: 'see https://x.org/a.' })).toMatchObject({ kind: 'url', url: 'https://x.org/a' })
  })
  it('falls back to the subject when text is empty, and to null when nothing is there', () => {
    expect(parseShared({ title: 'Buy milk' })).toEqual({ kind: 'text', text: 'Buy milk', title: undefined })
    expect(parseShared({})).toBeNull()
    expect(parseShared({ text: '   ' })).toBeNull()
  })

  it('web share of the same URL in title, text and url becomes one clip, not three', () => {
    const url = 'https://www.instagram.com/p/AbCdEfGhIjK/'
    expect(parseShared({ title: url, text: url, url })).toEqual({ kind: 'url', url, title: undefined })
  })

  it('web share with a caption plus the same link in text and url keeps the caption once', () => {
    const url = 'https://www.instagram.com/p/AbCdEfGhIjK/'
    expect(parseShared({ title: 'Sunset in Madrid', text: `Sunset in Madrid ${url}`, url })).toEqual({
      kind: 'url',
      url,
      title: 'Sunset in Madrid',
    })
  })

  it('paste of the same URL two or three times is one link, not a note of copies', () => {
    const url = 'https://www.instagram.com/reel/AbCdEfGhIjK/'
    expect(parseShared({ text: `${url}\n${url}\n${url}` })).toEqual({ kind: 'url', url, title: undefined })
    expect(soleRepeatedUrl(`${url} ${url}`)).toBe(url)
  })

  it('does not collapse two different URLs pasted together', () => {
    const text = 'https://example.com/one\nhttps://example.com/two'
    expect(parseShared({ text })).toEqual({ kind: 'text', text, title: undefined })
    expect(soleRepeatedUrl(text)).toBeNull()
  })
})

describe('takeShareSearch', () => {
  beforeEach(() => resetShareSearch())

  it('reads a PWA share target query once so Strict Mode cannot import it twice', () => {
    const search = '?title=Sunset&text=https%3A%2F%2Fig.com%2Fp%2Fx&url=https%3A%2F%2Fig.com%2Fp%2Fx'
    expect(takeShareSearch(search)).toEqual({
      title: 'Sunset',
      text: 'https://ig.com/p/x',
      url: 'https://ig.com/p/x',
    })
    expect(takeShareSearch(search)).toBeNull()
  })

  it('ignores a page with no share query', () => {
    expect(takeShareSearch('')).toBeNull()
    expect(takeShareSearch('?foo=1')).toBeNull()
  })
})
