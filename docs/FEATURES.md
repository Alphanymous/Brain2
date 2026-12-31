# Feature guide (v0.5.1)

Brain2 is the product name (owner: Ber Fer). The shipped app, package names, and UI strings are still Mindvault.

Current tagged release is **v0.5.1**, a Stitch visual follow-on to the v0.5.0 identity release (tokens, Home/Daily chrome, Graph HUD; galaxy Space/Cloud/Atlas and LAN PWA pairing unchanged). Phone sync is still the LAN PWA. This guide describes the v0.5.1 app.

## Home and collections
Home shows vault counts, a graph preview, recent captures, what you were reading, your prompt shelf, pinned items, and today's daily note. A collection is a saved filter (type, tag, folder, text, "updated in the last N days", "never opened", pinned). Built-ins: New, Pinned, This week, To read, PDFs. Open the Library, apply filters, press **Save as collection**. "Unread" is tracked per device.

## Daily notes
**Daily** (sidebar and phone tab bar) opens one note per calendar day, titled with the date (`2026-12-06`), so `[[2026-12-06]]` links to it. The note is filed in the Daily folder. Two devices that start the same day write to the same note.
- The week strip jumps between days. Dots mark what was captured that day.
- **Intentions** are checklist items on the day's note. **Quick log** appends a timestamped entry under Log. Dictate works in the quick log when the browser has a speech service.
- The page lists items captured that day, pictures from those items, linked references, and unlinked mentions of the date. **Link note** turns a plain mention into a `[[link]]`.
- Home has a **Today's daily note** card. The streak pill opens Daily.

## Search
- Plain words: ranked by title, tags, folder, body.
- Word forms and topics work offline: "prices" finds "pricing", "budget" finds finance notes. Results labeled **topic** matched by concept, not by the exact word.
- **Meaning search (optional)**: if an OpenAI-compatible embeddings endpoint is already stored in settings, results labeled **meaning** come from those embeddings. The index stays on the device. The current Settings tabs (General, Sync, Capture, Data, About) have no control to add that endpoint.
- Prefixes: `>` commands, `#` tags, `@` folders and collections.

## Related notes
Every item shows similar items. **Link** appends `Related: [[Title]]` so the connection appears in the graph.

## Prompts
Open **Prompts** for the toolbox. Fill `{{variables}}` once; answers are remembered across prompts on this device. **Copy for** records which model you used it with. **New variant** copies a prompt (frontmatter `variant_of`) so you can reword it without losing the original. **Run it now** appears when a chat endpoint is already stored in settings. The current Settings tabs have no AI screen to enter one.

## Writing
Edit mode has a formatting bar: link a note `[[ ]]`, heading, bold, italic, task, tag and code. Ctrl+B and Ctrl+I work too, and Ctrl+Z undoes any of them.
- Buttons toggle: bold on bold text removes it; heading and task replace a marker already on the line (`# Title` becomes `## Title`, `- milk` becomes `- [ ] milk`) and apply to every selected line.
- **Tag** on selected words turns them into a tag ("deep work" becomes `#deep-work`).
- Read mode shows Obsidian-style callouts (`> [!tip] Title`; without a title the type is shown), task lists as cards, and code blocks with the language and a copy button.
- Under a note, **Mentioned in** quotes the line of each note that links to it, including links written by slug or file name.

## Pictures and carousels
In Edit, **Picture** or **Carousel** (or paste / drop) stores images with the note as `![description](mv-image:<id>)`. Pictures on consecutive lines show as a swipeable carousel in Read mode, up to 15 per carousel. **Carousel** adds pictures one at a time. HEIC photos are refused.

## Capture and image-to-text
Capture (`Ctrl+N`, the + button, paste, drag-drop, the PWA share target, or Android **Share → Mindvault**) files a link, PDF, Markdown/text file, prompt, or other file. One share action becomes one note (duplicate payloads are dropped). Several pictures in one share become one carousel, filed in Pictures. A single image dropped, pasted, added, or shared is OCR'd offline (English and Spanish) into a readable note; **Image to text** is the explicit camera/screenshot button for the same engine. Plain captured text is shaped into headings and lists. Scanned PDFs (no selectable text) have their first pages OCR'd. The home-screen PWA share target is still GET-only (title/text/url) and cannot receive a photo.

## Graph
- **3D Space** (default) draws the vault as a rounder galaxy-neural cloud you can drag to orbit. **Cloud** is the flat view of the same cloud. **Atlas** shows one glowing orb per region on a ring; click an orb to fly in, click empty space (or press Esc) to go back to the ring.
- The **3D Space / Cloud / Atlas** switch is remembered on the device. **Open in graph** from a note never starts in Atlas (Atlas shows regions, not single notes). If Atlas was remembered, that link opens 3D Space centred on the note.
- Settings on the graph page cover filters, Neon / Stars / Glow styles, arrows, colour groups, and layout forces. Default style is Neon.
- The **Regions** list flies to a region. Region colours come from the folder name, so they stay the same when folders are added, and match the Clusters page.
- Notes have no mini graph; use **Open in graph**. **Isolate** shows the selected star and notes within two connections.
- Keys: F show everything, Tab next connection, Enter open, Esc let go (a selected note first, then back out of an Atlas region).

## Clusters & Tags
The **Clusters** page (sidebar, or `>` in the palette) shows each region (top-level folder) with its size, how much of it is linked and its most linked note, plus tag usage, tags used only once, the two tags that appear together most, and the most linked items.

## Reader and highlights
PDFs open in the app (PDF / Text / Edit switch). Select text, choose a color. Web clips and notes support highlights in Read mode. The Highlights panel lists them; **Note** creates a note with the quote and a link back (PDF notes link to the page). Highlights are stored with the item and sync like any edit.

## Trash and version history
Deleting an item moves it to **Settings → Data → Trash** for 30 days on this device, with its files. The delete toast has **Undo**. Restore or **Empty Trash** from that card. Items deleted on another device land in this device's Trash after they sync. Trash is per device and is not synced as a trash list.
- Each note keeps the last 20 earlier versions on this device: one per 10 minutes of editing, plus one whenever sync or a restore replaces the text. Open **Earlier versions** on the note to read or restore one. Restoring keeps the text it replaced as a version.
- Trash and versions stay on the device. They are not in backup files.

## Backups
Settings → Data can save or restore a JSON backup of live items (and pictures/files up to a size cap). The desktop app also writes `Documents/Mindvault backups/mindvault-backup-YYYY-MM-DD.json` once a week and keeps the newest 8. Browser and Android show a Home reminder instead, because they cannot save a file without a tap.

## Sync
No-setup sync comes first: pair a phone with the desktop app over Wi-Fi. iOS and Android use the pairing link as a PWA (open in Safari or Chrome, then Add to Home Screen). That is how they sync today and must keep working. Or pick a folder that Google Drive, OneDrive, Dropbox, or Nextcloud already keeps in sync. Google Drive with your own OAuth client ID is under Settings → Sync → Advanced. See [PHONE_AND_CLIPPER.md](PHONE_AND_CLIPPER.md) and [GOOGLE_DRIVE_SETUP.md](GOOGLE_DRIVE_SETUP.md).

## Keyboard
`?` shows all shortcuts. Letter shortcuts are ignored while typing in a field.

## Voice
Capture → **Dictate** uses the browser speech service (Chrome, Edge, Safari). Not available in the Windows or Linux desktop apps (Electron has no speech service) and usually not in the Android app's WebView; use the keyboard's microphone key there.

## Android widget and shortcuts
Add the **Mindvault** widget from the widget picker, or long-press the app icon for Capture / Voice / Search.

## Linux builds
Linux first shipped in v0.4.0: `Mindvault-<version>-linux-x86_64.AppImage` and `Mindvault-<version>-linux-x64.tar.gz`. Build locally with `npm run dist:linux`. The Linux desktop app uses the same pairing, folder sync, clipper, and weekly backup paths as the Windows app.
