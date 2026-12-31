<p align="center">
  <img src="assets/brain2-banner.png" alt="Brain2, a personal second brain" width="720">
</p>

# Brain2

Brain2 is a local-first personal second brain. It used to be called Mindvault. Owner: **Ber Fer**.

The GitHub repository (`Alphanymous/mindvault`), npm package, window title, Android `applicationId`, and release files still say **Mindvault**. These docs use Brain2. The shipped app name stays Mindvault until a later package rename.

It is for one person who wants notes, a knowledge graph, pictures, prompts, and captured pages on their own devices (phone and computer) without a hosted account.

## Releases

| Version | Status |
| --- | --- |
| **v0.5.1** | Current release. Stitch visual follow-on after the identity release. Download [web, Windows, Linux, and Android](https://github.com/Alphanymous/Brain2/releases/tag/v0.5.1). |
| **v0.5.0** | Previous tagged release: Brain2 identity (31 Dec 2026). |

## What ships (v0.5.1)

One TypeScript/React codebase, four targets:

| Target | How | Output |
| --- | --- | --- |
| Website / installable PWA | Vite + `vite-plugin-pwa` | `dist/` (releases also ship `mindvault-web.zip`) |
| Windows app | Electron + electron-builder | `release/Mindvault.Setup.<version>.exe` (GitHub shows `Mindvault Setup <version>.exe`), `release/Mindvault-<version>-win.zip` (portable) |
| Linux app | Electron + electron-builder (`npm run dist:linux`) | `release/Mindvault-<version>-linux-x86_64.AppImage`, `release/Mindvault-<version>-linux-x64.tar.gz` |
| Android app | Capacitor | `release/Mindvault-debug.apk` (needs JDK + Android SDK, see below) |

Only [Obsidian](https://obsidian.md/) was used as a feature reference. All code here is original.

## Direction

Brain2 is meant to cover a knowledge graph, notes, carousels, images, advice, prompts, and a **link hub** for captured websites. Closer to EleSync, at a personal scale.

v0.5.1 has notes, the graph, pictures and carousels, prompts, capture (including image-to-text), and phone / folder / Drive sync. v0.5.0 was the Brain2 name and logo, rounder galaxy-neural 3D Space, share-sheet dedupe, captured-note formatting, and carousel filing. This patch is the Stitch visual restyle (tokens, Home/Daily chrome, Graph HUD) already on `main`. **Advice** (ask the vault, a briefing from today's notes) and a dedicated **link hub** are product surfaces, not in this release. OCR works; extraction quality and formatting still need work. Graph look is 3D Space by default (Neon / Stars / Glow). Phone sync stays the LAN PWA (pairing link, then Add to Home Screen).

## What it does

- **Home dashboard**: continue where you left off, a prompt shelf with one-tap copy, pinned items, recent captures, today's daily note, and **smart collections** (saved filters such as "To read" or "This week" that update themselves; save your own from any filter in the Library).
- **Daily notes**: one note per day, titled with the date, with intentions, a quick log, what you captured that day, and links to notes that mention the date.
- **Search**: `Ctrl K` fuses exact words, word forms and topics ("money" finds your invoices) and highlights the matching passage. An embeddings endpoint already stored in settings can add meaning-based matches. Every note shows a **Related** panel with one-click suggested `[[links]]`.
- **Prompt toolbox**: favorites, categories, variants, "recently used", copy-for-a-model with usage counts, remembered `{{variable}}` answers (so a prompt copies filled-in from the shelf), optional "Run it now" against a stored chat endpoint, and Share on mobile.
- **PDF and web reader with highlights**: open the original PDF in the app, select text, pick a color. Highlights stay with the document and each one can become a note that links back to the exact page.
- **Keyboard-first**: `>` commands, `#` tags and `@` folders/collections inside search, vim-style `g h` / `g l` / `g g` / `c` / `n` / `p` shortcuts (`?` lists them), and **voice capture** (Dictate in Capture, or hold the + button on a phone).
- **Android extras**: home-screen widget (Capture, Voice, Search, Prompts), long-press launcher shortcuts and the share sheet.

- **Capture** (`Ctrl+N`, the + button, paste anywhere, drag files in, or the PWA share target): a link becomes a clipped web page (readable text + original link), a PDF has its text extracted and the original kept (scanned PDFs are OCR'd), Markdown/text files become notes, a single dropped or pasted image is OCR'd, several pictures become a carousel, anything else is stored as a file, pasted text that reads like an AI prompt becomes a prompt. **Image to text** in Capture runs the same offline OCR (English and Spanish) on a screenshot or photo.
- **Auto-filing**: every capture gets a type, a folder and tags straight away, learned from the folders and tags you already use. New, unopened items show under **New** on Home and in the sidebar; change the folder or tags from the item itself.
- **Prompts**: one-click copy, with `{{variables}}` filled from small input fields first.
- **Notes**: Markdown with `[[wikilinks]]` (autocomplete after `[[`), `[[Note|alias]]`, `#tags`, backlinks panel, renaming a note updates links pointing at it, links to missing notes can be created in one click. Pictures and carousels go in the note as Markdown. **Earlier versions** on the note keep the last 20 texts on this device.
- **Graph**: **3D Space** is the default (drag to orbit). **Cloud** is the flat view; **Atlas** is one orb per region. Zoom, pan or orbit, drag nodes, search, isolate a neighbourhood, filter, and switch Neon / Stars / Glow. Notes have no mini graph; **Open in graph** focuses the full graph on that note.
- **Search**: `Ctrl+K` palette over titles, tags, folders and full text, plus actions.
- **Phone ↔ computer pairing** over Wi-Fi with a QR code, no Google account needed. On iOS and Android the working method is the pairing link in the phone browser (Safari / Chrome), then Add to Home Screen (the PWA). See [docs/PHONE_AND_CLIPPER.md](docs/PHONE_AND_CLIPPER.md). Pairing works from the Windows and Linux desktop apps and has been used on Ber's devices. Do not pair from a hosted https site (mixed content).
- **Trash**: deleted items stay 30 days on this device (Settings → Data), with Undo on the delete toast.
- **Share sheet** on Android ("Share → Mindvault" for links, text, images, PDFs) and a **browser clipper** bookmarklet for the desktop app.
- **Settings**: tabs for General, Sync, Capture, Data and About. Guided Google sign-in with direct links and a client-ID check, a page-download setup, Trash, backups, and a **Test** button on Drive and page download.
- **Dark and light** themes (Obsidian Glass look) with matching icons on web, Windows, Linux and Android.
- **Offline first**: data lives in IndexedDB on the device; the PWA works without a network.
- **Folder sync** (optional): pick a folder that Google Drive, OneDrive, Dropbox or Nextcloud already keeps up to date.
- **Google Drive sync** (optional, Advanced, bring your own OAuth client ID): see [docs/GOOGLE_DRIVE_SETUP.md](docs/GOOGLE_DRIVE_SETUP.md).
- **Rule-based filing** works offline. Optional chat and embeddings endpoints still exist in stored settings and in the code (sorting, meaning search, **Run it now**), but the current Settings tabs have no screen to enter them.

See [docs/FEATURES.md](docs/FEATURES.md) for the longer feature guide.

## Quick start

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # unit tests (570 tests: parsing, classification, graph, search, sync, trash, daily notes, OCR)
npm run build        # type-check + production web build + PWA service worker
```

Open **Settings → Add sample notes** to see a connected demo vault and graph.

### Releasing

Bump `"version"` in `package.json` (and `versionCode` / `versionName` in `android/app/build.gradle`) and merge it to `main`. The **Release** workflow sees a version with no tag yet, tags it `vX.Y.Z` on that commit, runs the tests, builds the web, Windows, Linux and Android bundles, and publishes them as a GitHub Release. Pushing a `v*` tag by hand, or **Run workflow** with an existing tag, still works. The tag logic is [scripts/release-tag.sh](scripts/release-tag.sh).

**v0.5.1** is the Stitch visual follow-on after the v0.5.0 identity release.

### Website / PWA

`npm run build` produces a static site in `dist/` (relative base, so it works from any sub-path). Host it anywhere over HTTPS (GitHub Pages, Netlify, Cloudflare Pages, your own server) and use the browser's *Install* button. Add the site origin to your Google OAuth client if you want Drive sync.

### Windows app

```bash
npm run dist:win
```

Produces `release/Mindvault.Setup.<version>.exe` (NSIS installer; for 0.5.1 that is `Mindvault.Setup.0.5.1.exe`) and `release/Mindvault-<version>-win.zip` (unzip and run `Mindvault.exe`, no install). Needs roughly 1.5 GB of free disk during packaging; if the system drive is tight, build elsewhere:

```powershell
$env:TEMP='D:\tmp'; $env:TMP='D:\tmp'; npx electron-builder --win --publish never --config.directories.output=D:/mindvault-build/release
```

(On a nearly full C: drive the NSIS step fails with `error creating mmap`, and 7-Zip fails with exit code 2.) Do not run `npm run dev` while packaging: on Windows the Vite file watcher can lock `release/` (the config now ignores it).

The app serves its bundled UI from `http://localhost:47821` (falls back to a random port if busy) so Google Sign-In has a legal origin; register `http://localhost:47821` in your OAuth client. Web clipping works without CORS limits because pages are fetched by the Electron main process (private/LAN addresses are refused). The build is **unsigned**, so SmartScreen shows a warning on first run.

### Linux app

```bash
npm run dist:linux
```

Produces `release/Mindvault-<version>-linux-x86_64.AppImage` and `release/Mindvault-<version>-linux-x64.tar.gz`. Make the AppImage executable (`chmod +x`) and run it, or unpack the tar.gz. The same localhost origin, pairing server, clipper and weekly backups as the Windows app apply. Linux files first shipped in v0.4.0.

### Android APK

This machine needs a JDK 21+ and the Android SDK. Check with `java -version` and `echo %ANDROID_HOME%`. If missing, review and run once:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/setup-android.ps1   # JDK 21 via winget + Android cmdline tools + platform 36 (about 1 GB download)
# open a NEW terminal so JAVA_HOME / ANDROID_HOME apply, then:
npm run apk
```

Tip: if C: is short on space, put the JDK, SDK and Gradle cache on another drive and set `JAVA_HOME`, `ANDROID_HOME` and `GRADLE_USER_HOME` before building (that is how the first APK was built). `npm run apk` runs [scripts/build-apk.ps1](scripts/build-apk.ps1): web build, `cap add android` (first time), `cap sync`, `gradlew assembleDebug`, and copies the result to `release/Mindvault-debug.apk`. Enable "install unknown apps" on the phone and open the file. A debug APK is signed with the debug key; for the Play Store make a release keystore and run `gradlew bundleRelease`.
The Capacitor config turns on `CapacitorHttp`, so web clipping on Android bypasses CORS. Android Studio steps: [README-ANDROID.md](README-ANDROID.md).

## Project layout

```
src/core      pure logic, unit tested: markdown/wikilinks/tags, classify, links+graph, search, readable (HTML→Markdown), prompts, daily notes, trash/versions
src/data      IndexedDB (idb), reactive store, sample vault, backups
src/import    PDF text extraction (pdf.js), web clipping, capture routing, OCR
src/sync      pairing, folder sync, Google token flow, Drive appDataFolder sync, last-writer-wins planner, conflict copies
src/ui        React screens: Home, Daily, Library, Item, Prompts, Graph (canvas), Clusters, Palette, Capture, Settings
electron/     main + preload (local static server, CORS-free fetch, pairing, folder sync, weekly backups)
scripts/      icon generation, Android setup + APK build, release tag
docs/         feature guide, Google Drive setup, phone pairing and clipper
assets/       Brain2 banner and galaxy-constellation icon master (`brain2-banner.png`, `brain2-icon.png`); `npm run icons` sizes the master for PWA, Electron and Android
```

## Design choices

- **Vite + React + TypeScript**: one build feeds the PWA, Electron and Capacitor unchanged.
- **Canvas graph with d3-force physics and custom rendering** instead of a graph library, for hover/glow/label control and low overhead on phones.
- **Rule-based classifier with a clean LLM hook**: deterministic, offline, explainable ("mentions typescript, compiler"), and it learns from your own folders.
- **Drive `appDataFolder` + `drive.appdata` scope**: non-sensitive scope (no Google review), hidden from the Drive UI, one small JSON file per item.
- **Last-writer-wins sync** per item, with a conflict copy when both sides edited the same item since they last agreed: simple and predictable for one person on a few devices.

See [KNOWN_GAPS.md](KNOWN_GAPS.md) for what is not done or not verified.

## License

MIT, see [LICENSE](LICENSE).
