# Phone pairing, share sheet and browser clipper

Brain2 is the product name. The shipped app, APK, and share-sheet label are still Mindvault.

**How iOS and Android sync today:** open the pairing link from the desktop app in the phone browser, then add that page to the home screen (the PWA). That path has been used on Ber Fer's devices and must keep working. A *hosted https* copy of the site cannot pair: the browser blocks the computer's plain-http LAN server (mixed content). Open the pairing link itself.

## 1. Pair your phone with the desktop app (same Wi-Fi, no Google)

The desktop app serves the web app on your home network. The phone runs that app in the browser or as a home-screen PWA. Notes stay on the phone in that app's storage.

1. On the computer (Windows or Linux): Mindvault → **Settings → Sync → Pair your phone** → switch on *Allow phone pairing on this network*.
   A QR code and a link such as `http://192.168.1.5:47822/#/pair/<code>` appear. The first time, Windows asks whether to allow Mindvault through the firewall: choose **Private networks**.
2. On the phone:
   - **iPhone:** scan the QR with the camera or paste the link into Safari. The page loads from the computer, pairs itself and syncs. Then **Share → Add to Home Screen**.
   - **Android:** open the same link in Chrome. The page pairs and syncs. Add it to the home screen (Chrome menu → **Add to Home Screen** / **Install app**) so it stays as an app.
   - **Android APK (optional):** Settings → *Sync with your computer* → **Scan QR code** (or paste the link) → Pair. The APK is another client, not the daily iOS/Android path.
3. After pairing, the phone syncs about every minute while the app is open, and when you open it. Notes, prompts, links and PDF originals travel both ways. Newest edit wins per item, except when both sides edited the same item since they last synced: then the older edit is kept as a conflict copy. Deletions sync.

Security: the code is a random 128-bit secret used as an HMAC key. Requests are signed; the code itself is not sent on `/api/rpc`. Traffic on home Wi-Fi is **not encrypted**, so use it on networks you trust. *Reset pairing code* in Settings disconnects every phone. Turning the switch off closes the port.

## 2. Share sheet (Android app)

Install the APK, then in Chrome, a file manager, WhatsApp, anywhere: **Share → Mindvault**. Links become web clips (title and readable text are fetched), text becomes a note or prompt, a single photo is OCR'd, several pictures become a carousel, PDFs and text files are imported with their text extracted (scanned PDFs are OCR'd). Everything is filed automatically and shows under New. Files over 40 MB are skipped.

The installed PWA gets the same share target on Android Chrome when the site is hosted over https.

## 3. Browser clipper (desktop)

Settings → **Browser clipper** → drag *Save to Mindvault* to your bookmarks bar (or copy it and paste as the URL of a new bookmark).
Click it on any page to send the rendered page, so pages behind a login and JavaScript-built pages work. Select text first to save only the selection. Mindvault must be running.

Limits: sites with a strict Content-Security-Policy (for example github.com) block bookmarklets; Chrome may ask to allow access to local network devices the first time.
