/** Decide what one share action should save, so it never becomes two copies of the same document. */

import { isImageFile } from '../core/images'
import { canonicalShareUrl, soleRepeatedUrl } from './shared'

export interface SharedFile {
  name: string
  mime: string
  b64?: string
  tooLarge?: boolean
}

export interface SharedPayload {
  /** Set by the widget / launcher shortcuts: capture | dictate | search | prompts */
  shortcut?: string
  text?: string
  subject?: string
  files?: SharedFile[]
}

export interface SharePlan {
  /** Text or link to save as its own item, when it adds something the files don't. */
  note?: { text?: string; title?: string }
  files: SharedFile[]
}

export type ShareKind = 'carousel' | 'single-image' | 'mixed' | 'files'

export interface ShareClassification {
  kind: ShareKind
  images: SharedFile[]
  others: SharedFile[]
}

/** Decide whether a batch of shared files is a picture carousel, one photo, mixed, or ordinary files. */
export function classifyShareFiles(files: SharedFile[]): ShareClassification {
  const images = files.filter((f) => isImageFile(f.name, f.mime))
  const others = files.filter((f) => !isImageFile(f.name, f.mime))
  if (images.length >= 2 && others.length === 0) return { kind: 'carousel', images, others }
  if (images.length === 1 && others.length === 0) return { kind: 'single-image', images, others }
  if (images.length >= 1) return { kind: 'mixed', images, others }
  return { kind: 'files', images, others }
}

export interface ShareImport {
  notes: { text?: string; title?: string }[]
  files: SharedFile[]
  shortcuts: string[]
}

const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase()
const stem = (name: string) => name.replace(/\.[a-z0-9]{1,8}$/i, '')

/** Ignore a second delivery of the same share (plugin load + onNewIntent, overlapping drains). */
const REPLAY_MS = 10_000

const claims = new Map<string, number>()

function decodeText(b64: string): string | null {
  try {
    const bin = atob(b64)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes)
  } catch {
    return null
  }
}

function fileIdentity(f: SharedFile): string {
  if (f.b64) return `b64:${f.b64}`
  return `meta:${f.mime}\0${f.name}\0${f.tooLarge ? 1 : 0}`
}

function uniqueFiles(files: SharedFile[]): SharedFile[] {
  const seen = new Set<string>()
  const out: SharedFile[] = []
  for (const f of files) {
    const id = fileIdentity(f)
    if (seen.has(id)) continue
    seen.add(id)
    out.push(f)
  }
  return out
}

function noteKey(note: { text?: string; title?: string }): string {
  const text = (note.text ?? '').trim()
  const repeated = soleRepeatedUrl(text)
  const url = canonicalShareUrl(text) ?? (repeated ? canonicalShareUrl(repeated) : null)
  if (url) return `url:${url}`
  const titleUrl = canonicalShareUrl((note.title ?? '').trim())
  if (!text && titleUrl) return `url:${titleUrl}`
  return `text:${norm(text)}|${norm(note.title ?? '')}`
}

/**
 * Apps that share a file usually also fill the text and subject fields with the file's name, a link to it,
 * or (for text files) the whole content. Saving those as well gives two copies of one document.
 * With files present, the text is kept only when it says something the files don't.
 */
export function planShare(p: SharedPayload): SharePlan {
  const files = uniqueFiles(p.files ?? [])
  const text = p.text?.trim() ?? ''
  const subject = p.subject?.trim() ?? ''
  if (!files.length) return text || subject ? { note: { text: p.text, title: p.subject }, files } : { files }
  if (!text) return { files }

  const t = norm(text)
  const names = files.flatMap((f) => [norm(f.name), norm(stem(f.name))])
  const sameAsName = names.includes(t) || (subject !== '' && norm(subject) === t)
  const onlyLink = /^https?:\/\/\S+$/i.test(text) || !!soleRepeatedUrl(text)
  const sameAsContent = files.some((f) => {
    if (!f.b64 || !(f.mime.startsWith('text/') || /\.(md|markdown|txt)$/i.test(f.name))) return false
    const body = decodeText(f.b64)
    return body !== null && norm(body) === t
  })
  if (sameAsName || onlyLink || sameAsContent) return { files }
  return { note: { text: p.text, title: p.subject }, files }
}

/**
 * One share action can arrive as several identical payloads (Instagram carousel, plugin load + onNewIntent).
 * Distinct carousel slides stay; copies of the same slide or the same link do not.
 */
export function planShareBatch(batch: SharedPayload[]): ShareImport {
  const shortcuts: string[] = []
  const seenShortcut = new Set<string>()
  const notes: { text?: string; title?: string }[] = []
  const seenNotes = new Set<string>()
  const files: SharedFile[] = []

  for (const p of batch) {
    if (p.shortcut) {
      if (seenShortcut.has(p.shortcut)) continue
      seenShortcut.add(p.shortcut)
      shortcuts.push(p.shortcut)
      continue
    }
    const plan = planShare(p)
    if (plan.note) {
      const key = noteKey(plan.note)
      if (!seenNotes.has(key)) {
        seenNotes.add(key)
        notes.push(plan.note)
      }
    }
    files.push(...plan.files)
  }
  return { notes, files: uniqueFiles(files), shortcuts }
}

export function resetShareImportClaims(): void {
  claims.clear()
}

export function shareNoteImportKey(note: { text?: string; title?: string }): string {
  return `note:${noteKey(note)}`
}

export function shareFileImportKey(f: SharedFile): string {
  return `file:${fileIdentity(f)}`
}

/** True the first time this share is seen in the replay window; false for a duplicate delivery. */
export function claimShareImport(key: string, now = Date.now()): boolean {
  const prev = claims.get(key)
  if (prev !== undefined && now - prev < REPLAY_MS) return false
  claims.set(key, now)
  return true
}
