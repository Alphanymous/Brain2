import { useMemo } from 'react'
import { applyCollection, isEmptyQuery, newCollectionId, type CollectionQuery } from '../core/collections'
import { imageIds } from '../core/images'
import { CATCH_ALL_FOLDERS, groupLibrary, LIBRARY_SHELVES, type LibraryShelf } from '../core/library'
import { excerpt } from '../core/markdown'
import type { Item, ItemType } from '../core/types'
import { createItem, useAppState } from '../data/store'
import { allCollections, deleteCollection, saveCollection, useUsage } from '../data/usage'
import { Icon } from './Icon'
import { go, href, type Route } from './router'
import { toast } from './toast'
import { TYPE_META, hostOf, timeAgo } from './util'

type LibraryRoute = Extract<Route, { name: 'library' }>

const MAX_TAG_CHIPS = 8
/** Items shown per topic in the grouped Library view before "See all". */
const ITEMS_PER_TOPIC = 6

function Section({
  title, icon, count, items, seeAll, subfolders,
}: {
  title: string
  icon: string
  count: number
  items: Item[]
  seeAll?: string
  subfolders?: Map<string, number>
}) {
  return (
    <section className="topic-section">
      <header className="section-head">
        <h2><Icon name={icon} size={16} /> {title} <small className="muted">{count}</small></h2>
        {seeAll && count > ITEMS_PER_TOPIC && <a className="see-all" href={seeAll}>See all</a>}
      </header>
      {subfolders && subfolders.size > 0 && !(subfolders.size === 1 && [...subfolders.values()][0] === count) && (
        <div className="filters lib-filters subfolders">
          {[...subfolders.entries()].sort((a, b) => b[1] - a[1]).map(([sub, n]) => (
            <a key={sub} className="chip" href={href({ name: 'library', folder: `${title}/${sub}` })}>{sub} <small>{n}</small></a>
          ))}
        </div>
      )}
      <ul className="grid">{items.slice(0, seeAll ? ITEMS_PER_TOPIC : items.length).map((it) => <LibraryCard key={it.id} item={it} />)}</ul>
    </section>
  )
}

function LibraryOverview({ items }: { items: Item[] }) {
  const { pinned, topics, shelves } = groupLibrary(items)
  return (
    <div className="topic-sections">
      {pinned.length > 0 && (
        <Section title="Pinned" icon="sparkle" count={pinned.length} items={pinned} seeAll={href({ name: 'library', c: 'pinned' })} />
      )}
      {topics.map((g) => (
        <Section
          key={g.name}
          title={g.name}
          icon="folder"
          count={g.items.length}
          items={g.items}
          seeAll={href({ name: 'library', folder: g.name })}
          subfolders={g.subfolders}
        />
      ))}
      {shelves.map((s) => {
        const meta = LIBRARY_SHELVES.find((x) => x.id === s.id)!
        return (
          <Section
            key={s.id}
            title={meta.name}
            icon={meta.icon}
            count={s.items.length}
            items={s.items}
            seeAll={href({ name: 'library', shelf: s.id })}
          />
        )
      })}
    </div>
  )
}

export function Library({ route }: { route: LibraryRoute }) {
  const { items, tags } = useAppState()
  const usage = useUsage()
  const collection = route.c ? allCollections(usage).find((c) => c.id === route.c) : undefined

  const query: CollectionQuery = useMemo(
    () => ({
      ...(collection?.query ?? {}),
      ...(route.folder ? { folder: route.folder } : {}),
      ...(route.type ? { types: [route.type as ItemType] } : {}),
      ...(route.shelf ? { shelf: route.shelf as LibraryShelf } : {}),
      ...(route.tag ? { tags: [...(collection?.query.tags ?? []), route.tag] } : {}),
    }),
    [collection, route.folder, route.type, route.shelf, route.tag],
  )

  const filtered = useMemo(() => {
    const list = applyCollection(items, query, { seen: new Set(usage.seen), now: Date.now() })
    return list.sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned))
  }, [items, query, usage.seen])

  // Only tags that tie several items together; one-off tags are noise in a filter row.
  const topTags = [...tags.entries()].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, MAX_TAG_CHIPS)
  const unfiltered = isEmptyQuery(query) && !collection
  // topics = real topic folders; catch-alls (Notes, Pictures, Documents…) are shelves, not topics
  const topics = useMemo(() => {
    const counts = new Map<string, number>()
    for (const i of items) {
      if (i.deleted) continue
      const top = i.folder.split('/')[0]
      if (top && !CATCH_ALL_FOLDERS.has(top)) counts.set(top, (counts.get(top) ?? 0) + 1)
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1])
  }, [items])
  const shelfMeta = LIBRARY_SHELVES.find((s) => s.id === route.shelf)
  const title = collection
    ? collection.name
    : route.folder
      ? route.folder.split('/').pop()!
      : shelfMeta
        ? shelfMeta.name
        : route.type
          ? (TYPE_META[route.type as ItemType]?.plural ?? 'Library')
          : route.tag
            ? `#${route.tag}`
            : 'Library'
  const canSave = !isEmptyQuery(query) && !collection?.builtin

  const newNote = async () => {
    const it = await createItem({ title: 'Untitled note', content: '', organized: true, type: 'note', folder: route.folder ?? '' })
    go({ name: 'item', id: it.id })
  }

  const saveAsCollection = () => {
    const name = prompt('Name this collection', title === 'Library' ? '' : title)?.trim()
    if (!name) return
    const c = { id: newCollectionId(name), name, icon: query.types?.length === 1 ? TYPE_META[query.types[0]].icon : 'tag', query }
    saveCollection(c)
    toast(`Saved collection “${name}”`)
    go({ name: 'library', c: c.id })
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          {route.folder && (
            <div className="crumbs">
              {route.folder.split('/').map((p, i, a) => (
                <a key={i} href={href({ name: 'library', folder: a.slice(0, i + 1).join('/') })}>{p}</a>
              ))}
            </div>
          )}
          <h1>{title}</h1>
          <p className="sub">{filtered.length} item{filtered.length === 1 ? '' : 's'}{collection ? ' · updates automatically' : ''}</p>
        </div>
        <div className="row">
          {canSave && (
            <button className="btn" onClick={saveAsCollection}><Icon name="tag" size={16} /> Save as collection</button>
          )}
          {collection && !collection.builtin && (
            <button
              className="btn ghost danger"
              onClick={() => {
                if (confirm(`Delete the collection “${collection.name}”? Your items stay.`)) {
                  deleteCollection(collection.id)
                  go({ name: 'library' })
                }
              }}
            >
              <Icon name="trash" size={16} />
            </button>
          )}
          <button className="btn primary" onClick={newNote}><Icon name="plus" size={16} /> New note</button>
        </div>
      </header>

      <div className="filters lib-filters" aria-label="Kind">
        <a className={`pill ${!route.shelf && !route.type ? 'on' : ''}`} href={href({ ...route, shelf: undefined, type: undefined })}>All</a>
        {LIBRARY_SHELVES.map((s) => (
          <a key={s.id} className={`pill ${route.shelf === s.id ? 'on' : ''}`} href={href({ ...route, shelf: s.id, type: undefined })}>
            <Icon name={s.icon} size={14} /> {s.name}
          </a>
        ))}
      </div>
      {topics.length > 1 && (
        <div className="filters lib-filters topic-row" aria-label="Topics">
          {topics.map(([t, n]) => {
            const on = route.folder === t || !!route.folder?.startsWith(t + '/')
            return (
              <a key={t} className={`chip topic ${on ? 'on' : ''}`} href={href({ ...route, folder: on ? undefined : t })}>
                <Icon name="folder" size={12} /> {t} <small>{n}</small>
              </a>
            )
          })}
        </div>
      )}
      {topTags.length > 0 && (
        <div className="filters lib-filters tagrow">
          {route.tag && <a className="chip on" href={href({ ...route, tag: undefined })}>#{route.tag} ✕</a>}
          {topTags.filter(([t]) => t !== route.tag).map(([t, n]) => (
            <a key={t} className="chip" href={href({ ...route, tag: t })}>#{t} <small>{n}</small></a>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="empty">
          <h2>Nothing here yet</h2>
          <p>{collection ? 'Nothing matches this collection right now.' : 'Everything you capture is filed here automatically.'}</p>
        </div>
      ) : unfiltered ? (
        <LibraryOverview items={filtered} />
      ) : (
        <ul className="grid">
          {filtered.map((it) => <LibraryCard key={it.id} item={it} />)}
        </ul>
      )}
    </div>
  )
}

export function LibraryCard({ item }: { item: Item }) {
  const meta = TYPE_META[item.type]
  const pictures = imageIds(item.content).length
  const kind = pictures >= 2 ? `Carousel · ${pictures}` : pictures === 1 ? 'Picture' : item.url ? hostOf(item.url) : meta.label
  return (
    <li className="card tile" data-type={item.type}>
      <a href={href({ name: 'item', id: item.id })} className="tile-link">
        <div className="tile-top">
          <span className="type-dot"><Icon name={pictures >= 2 ? 'carousel' : pictures === 1 ? 'image' : meta.icon} size={16} /></span>
          <span className="muted small">{item.folder || 'Unfiled'}</span>
        </div>
        <h3 className="clamp2">{item.title}</h3>
        <p className="muted clamp3">{excerpt(item.content, 160, item.title)}</p>
        <div className="meta">
          <span>{kind}</span>
          <span>{timeAgo(item.updatedAt)}</span>
        </div>
      </a>
    </li>
  )
}
