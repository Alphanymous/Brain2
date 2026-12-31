import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { toast } from '../ui/toast'
import { captureFile, captureFiles, captureShared, type CaptureResult } from './capture'
import { claimShareImport, classifyShareFiles, planShareBatch, shareFileImportKey, shareNoteImportKey, type SharedFile, type SharedPayload } from './sharePlan'

interface ShareReceiverPlugin {
  getPending(): Promise<{ items: SharedPayload[] }>
  addListener(event: 'shareReceived', cb: () => void): Promise<PluginListenerHandle>
}

function fileFrom(f: SharedFile): File {
  const bin = atob(f.b64 ?? '')
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new File([bytes], f.name, { type: f.mime })
}

function applyResult(r: CaptureResult, saved: { n: number }) {
  if (r.item) saved.n++
  if (r.warning) toast(r.warning, 'warn')
  if (r.error) toast(r.error, 'error')
}

/**
 * Android share sheet: "Share → Mindvault" from Chrome, a file manager, any app.
 * The native ShareReceiver plugin (android/…/ShareReceiverPlugin.java) queues what was shared;
 * this drains the queue at start-up and whenever the app is already open and receives a new share.
 * Returns a cleanup function. Does nothing outside the native app.
 *
 * PWA share-target (GET title/text/url in App.tsx) is a separate path and is not used here.
 */
export function initNativeShare(): () => void {
  if (!Capacitor.isNativePlatform()) return () => {}
  const plugin = registerPlugin<ShareReceiverPlugin>('ShareReceiver')
  let draining = false
  let queued = false

  const drain = async () => {
    if (draining) {
      queued = true
      return
    }
    draining = true
    try {
      do {
        queued = false
        let batch: SharedPayload[]
        try {
          batch = (await plugin.getPending()).items
        } catch {
          return
        }
        // Collapse duplicate deliveries first (Instagram carousel copies, load + onNewIntent).
        // Remaining pictures then become one carousel note instead of a note per image.
        const planned = planShareBatch(batch)
        const saved = { n: 0 }
        for (const shortcut of planned.shortcuts) {
          window.dispatchEvent(new CustomEvent('mv:quick', { detail: shortcut }))
        }
        const ready: File[] = []
        for (const f of planned.files) {
          if (f.tooLarge || !f.b64) {
            toast(`${f.name} is too large to import from the share sheet (40 MB limit).`, 'warn')
            continue
          }
          if (!claimShareImport(shareFileImportKey(f))) continue
          ready.push(fileFrom(f))
        }
        const kind = classifyShareFiles(ready.map((f) => ({ name: f.name, mime: f.type })))
        if (kind.images.length) {
          const [caption, ...extraNotes] = planned.notes
          if (caption) claimShareImport(shareNoteImportKey(caption))
          for (const r of await captureFiles(ready, caption)) applyResult(r, saved)
          for (const note of extraNotes) {
            if (!claimShareImport(shareNoteImportKey(note))) continue
            applyResult(await captureShared(note), saved)
          }
        } else {
          for (const note of planned.notes) {
            if (!claimShareImport(shareNoteImportKey(note))) continue
            applyResult(await captureShared(note), saved)
          }
          for (const f of ready) applyResult(await captureFile(f), saved)
        }
        if (saved.n) toast(`Saved ${saved.n} shared item${saved.n === 1 ? '' : 's'}`, 'ok', { label: 'View', href: '#/library?c=new' })
      } while (queued)
    } finally {
      draining = false
    }
  }

  void drain()
  let handle: PluginListenerHandle | undefined
  void plugin.addListener('shareReceived', () => void drain()).then((h) => (handle = h))
  return () => void handle?.remove()
}
