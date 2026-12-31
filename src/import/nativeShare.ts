import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { toast } from '../ui/toast'
import { captureFile, captureShared } from './capture'
import { claimShareImport, planShareBatch, shareFileImportKey, shareNoteImportKey, type SharedFile, type SharedPayload } from './sharePlan'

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

/**
 * Android share sheet: "Share → Mindvault" from Chrome, a file manager, any app.
 * The native ShareReceiver plugin (android/…/ShareReceiverPlugin.java) queues what was shared;
 * this drains the queue at start-up and whenever the app is already open and receives a new share.
 * Returns a cleanup function. Does nothing outside the native app.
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
        const planned = planShareBatch(batch)
        let saved = 0
        for (const shortcut of planned.shortcuts) {
          window.dispatchEvent(new CustomEvent('mv:quick', { detail: shortcut }))
        }
        for (const note of planned.notes) {
          if (!claimShareImport(shareNoteImportKey(note))) continue
          const r = await captureShared(note)
          if (r.item) saved++
          if (r.warning) toast(r.warning, 'warn')
          if (r.error) toast(r.error, 'error')
        }
        for (const f of planned.files) {
          if (f.tooLarge || !f.b64) {
            toast(`${f.name} is too large to import from the share sheet (40 MB limit).`, 'warn')
            continue
          }
          if (!claimShareImport(shareFileImportKey(f))) continue
          const r = await captureFile(fileFrom(f))
          if (r.item) saved++
          if (r.warning) toast(r.warning, 'warn')
          if (r.error) toast(r.error, 'error')
        }
        if (saved) toast(`Saved ${saved} shared item${saved === 1 ? '' : 's'}`, 'ok', { label: 'View', href: '#/library?c=new' })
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
