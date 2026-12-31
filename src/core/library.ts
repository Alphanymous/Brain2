import { isImageFile, isPictureLed } from './images'
import type { Item } from './types'

/** Folders the classifier falls back to when it can't tell the topic. */
export const CATCH_ALL_FOLDERS = new Set(['Notes', 'Reading', 'Documents', 'Files', 'Pictures', ''])

export type LibraryShelf = 'notes' | 'pictures' | 'pdfs' | 'web' | 'prompts' | 'files'

export const LIBRARY_SHELVES: { id: LibraryShelf; name: string; icon: string; singular: string }[] = [
  { id: 'notes', name: 'Notes', icon: 'note', singular: 'note' },
  { id: 'pictures', name: 'Pictures', icon: 'image', singular: 'picture' },
  { id: 'pdfs', name: 'PDFs', icon: 'pdf', singular: 'PDF' },
  { id: 'web', name: 'Web clips', icon: 'web', singular: 'web clip' },
  { id: 'prompts', name: 'Prompts', icon: 'prompt', singular: 'prompt' },
  { id: 'files', name: 'Files', icon: 'file', singular: 'file' },
]

export interface ShelfGroup {
  id: LibraryShelf
  items: Item[]
}

export interface TopicGroup {
  name: string
  items: Item[]
  subfolders: Map<string, number>
}

/** Where an item belongs on the Library/Home shelves. Type wins; picture-led notes sit with pictures. */
export function libraryShelf(item: Item): LibraryShelf {
  if (item.type === 'pdf') return 'pdfs'
  if (item.type === 'web') return 'web'
  if (item.type === 'prompt') return 'prompts'
  if (item.type === 'file') return isImageFile(item.fileName ?? '', item.mime ?? '') ? 'pictures' : 'files'
  const top = topFolder(item.folder)
  if (top && !CATCH_ALL_FOLDERS.has(top)) return 'notes'
  if (item.folder === 'Pictures' || item.folder.startsWith('Pictures/') || isPictureLed(item.content)) return 'pictures'
  return 'notes'
}

function topFolder(folder: string): string {
  return folder.split('/')[0] || ''
}

function isCatchAll(folder: string): boolean {
  return CATCH_ALL_FOLDERS.has(folder) || CATCH_ALL_FOLDERS.has(topFolder(folder))
}

/** Real topic folders, not type defaults (Notes, Pictures, Reading, Documents, Files). */
export function isTopicFolder(name: string): boolean {
  return !!name && !CATCH_ALL_FOLDERS.has(name)
}

/**
 * Unfiltered Library: pinned first, then real topic folders, then catch-all items grouped by kind
 * (notes / pictures / PDFs / web clips), so type defaults are not mixed in as fake topics.
 */
export function groupLibrary(items: Item[]): { pinned: Item[]; topics: TopicGroup[]; shelves: ShelfGroup[] } {
  const live = items.filter((i) => !i.deleted && i.status === 'organized')
  const pinned = live.filter((i) => i.pinned)
  const rest = live.filter((i) => !i.pinned)

  const topicMap = new Map<string, TopicGroup>()
  const remainder: Item[] = []
  for (const it of rest) {
    if (isCatchAll(it.folder)) {
      remainder.push(it)
      continue
    }
    const name = topFolder(it.folder) || 'Unfiled'
    const g = topicMap.get(name) ?? { name, items: [], subfolders: new Map<string, number>() }
    g.items.push(it)
    const sub = it.folder.split('/')[1]
    if (sub) g.subfolders.set(sub, (g.subfolders.get(sub) ?? 0) + 1)
    topicMap.set(name, g)
  }
  const topics = [...topicMap.values()].sort((a, b) => b.items.length - a.items.length)

  const byShelf = new Map<LibraryShelf, Item[]>()
  for (const it of remainder) {
    const id = libraryShelf(it)
    byShelf.set(id, [...(byShelf.get(id) ?? []), it])
  }
  const shelves = LIBRARY_SHELVES
    .map((s) => ({ id: s.id, items: byShelf.get(s.id) ?? [] }))
    .filter((s) => s.items.length > 0)

  return { pinned, topics, shelves }
}
