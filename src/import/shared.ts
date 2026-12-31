/** Interpret what other apps hand us through a share sheet (Android intent, PWA share target). */

export interface SharedInput {
  title?: string | null
  text?: string | null
  url?: string | null
}

export type SharedParsed = { kind: 'url'; url: string; title?: string } | { kind: 'text'; text: string; title?: string }

const URL_RE = /https?:\/\/[^\s<>"')\]]+/i

const TRACKING = /^(utm_|igshid$|igsh$|fbclid$|gclid$|si$|feature$)/i

const clean = (s?: string | null) => (s ?? '').trim()

function asHttpUrl(raw: string): string | null {
  const t = raw.trim()
  if (!t || /\s/.test(t)) return null
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(t) ? t : /^[\w-]+(\.[\w-]+)+(\/|$)/.test(t) ? `https://${t}` : null
  if (!withScheme) return null
  try {
    const u = new URL(withScheme)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : null
  } catch {
    return null
  }
}

/** Strip tracking params and www so copies of the same post compare equal. */
export function canonicalShareUrl(raw: string): string | null {
  const normalized = asHttpUrl(raw)
  if (!normalized) return null
  try {
    const u = new URL(normalized)
    u.hash = ''
    u.hostname = u.hostname.replace(/^www\./i, '').toLowerCase()
    for (const key of [...u.searchParams.keys()]) {
      if (TRACKING.test(key) || key.toLowerCase().startsWith('utm_')) u.searchParams.delete(key)
    }
    const path = u.pathname.replace(/\/+$/, '') || '/'
    const query = u.searchParams.toString()
    return `${u.protocol}//${u.hostname}${u.port ? `:${u.port}` : ''}${path}${query ? `?${query}` : ''}`
  } catch {
    return null
  }
}

/**
 * Clipboard and some share sheets paste the same link two or three times.
 * One URL, or N copies of the same URL, collapse to that URL; mixed text does not.
 */
export function soleRepeatedUrl(text: string): string | null {
  const parts = text.trim().split(/\s+/).filter(Boolean)
  if (parts.length < 2) return null
  const first = asHttpUrl(parts[0])
  if (!first) return null
  const key = canonicalShareUrl(first)
  if (!key) return null
  for (const part of parts) {
    if (canonicalShareUrl(part) !== key) return null
  }
  return first
}

function titleIfNotTheLink(title: string | undefined, url: string): string | undefined {
  if (!title) return undefined
  const titleKey = canonicalShareUrl(title)
  const urlKey = canonicalShareUrl(url)
  if (titleKey && urlKey && titleKey === urlKey) return undefined
  if (title.trim() === url.trim()) return undefined
  return title
}

/**
 * Chrome shares "https://page" in the text field; many apps share "Headline https://page".
 * A link on its own, or a link that ends the text, becomes a web clip. Longer text stays a note.
 */
export function parseShared(input: SharedInput): SharedParsed | null {
  const title = clean(input.title) || undefined
  const url = clean(input.url)
  const text = clean(input.text)

  if (/^https?:\/\/\S+$/i.test(url)) return { kind: 'url', url, title: titleIfNotTheLink(title, url) }

  const repeated = text ? soleRepeatedUrl(text) : null
  if (repeated) return { kind: 'url', url: repeated, title: titleIfNotTheLink(title, repeated) }

  if (!text) return title ? parseShared({ text: title }) : null

  const m = URL_RE.exec(text)
  if (m) {
    const rest = (text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length)).trim()
    const endsWithLink = text.endsWith(m[0])
    if (!rest || (endsWithLink && rest.length <= 200 && !rest.includes('\n\n'))) {
      const href = m[0].replace(/[.,;:!?]+$/, '')
      const restIsSameLink = !!rest && canonicalShareUrl(rest.split(/\s+/)[0] ?? '') === canonicalShareUrl(href)
      return { kind: 'url', url: href, title: titleIfNotTheLink(title, href) ?? (restIsSameLink ? undefined : rest || undefined) }
    }
  }
  return { kind: 'text', text, title }
}

let shareSearchTaken = false

/** Tests reset this so each case can consume a PWA share query again. */
export function resetShareSearch(): void {
  shareSearchTaken = false
}

/**
 * PWA share target (`?title=&text=&url=`). React Strict Mode remounts effects; the query is imported once.
 */
export function takeShareSearch(search: string): SharedInput | null {
  const raw = search.startsWith('?') ? search.slice(1) : search
  const q = new URLSearchParams(raw)
  if (!q.has('url') && !q.has('text') && !q.has('title')) return null
  if (shareSearchTaken) return null
  shareSearchTaken = true
  return { title: q.get('title'), text: q.get('text'), url: q.get('url') }
}
