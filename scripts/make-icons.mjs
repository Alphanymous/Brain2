// Brain2 mark: spiral galaxy with constellation nodes on deep navy.
// Source of truth is assets/brain2-icon.png. This script sizes it for PWA,
// Electron/Windows (.ico), Android launcher + adaptive icons + splash.
// Run: npm run icons
import sharp from 'sharp'
import { mkdirSync, writeFileSync } from 'node:fs'

const MASTER = 'assets/brain2-icon.png'
const BLACK = '#060a12'
const CYAN = '#3ee8ff'

const flatten = (size) => ({
  create: { width: size, height: size, channels: 3, background: BLACK },
})

async function resize(size) {
  return sharp(MASTER).resize(size, size, { fit: 'cover' }).png().toBuffer()
}

async function rounded(size) {
  // Master is already an iOS-style squircle on navy; don't mask it again.
  return sharp(flatten(size)).composite([{ input: await resize(size) }]).png().toBuffer()
}

async function squared(size) {
  return sharp(flatten(size)).composite([{ input: await resize(size) }]).png().toBuffer()
}

async function circled(size) {
  const mask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="#fff"/></svg>`,
  )
  const cut = await sharp(await resize(size))
    .composite([{ input: mask, blend: 'dest-in' }])
    .png()
    .toBuffer()
  return sharp(flatten(size)).composite([{ input: cut }]).png().toBuffer()
}

async function foreground(size) {
  const inner = Math.round(size * 0.7)
  const pad = Math.round((size - inner) / 2)
  const art = await sharp(MASTER).resize(inner, inner, { fit: 'cover' }).png().toBuffer()
  return sharp({
    create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([{ input: art, left: pad, top: pad }])
    .png()
    .toBuffer()
}

const out = async (file, buf) => {
  writeFileSync(file, buf)
  console.log('wrote', file)
}

mkdirSync('build', { recursive: true })
mkdirSync('assets', { recursive: true })

const full192 = await rounded(192)
const full512 = await rounded(512)
const full1024 = await rounded(1024)
await out('public/icon-192.png', full192)
await out('public/icon-512.png', full512)
await out('public/icon-maskable-512.png', await squared(512))
await out('build/icon.png', full512)
await out('assets/icon-only.png', full1024)

const fav = await sharp(full192).resize(128, 128).png({ compressionLevel: 9 }).toBuffer()
const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 128 128"><image width="128" height="128" href="data:image/png;base64,${fav.toString('base64')}"/></svg>`
writeFileSync('public/icon.svg', svg)
console.log('wrote public/icon.svg')

const sizes = [16, 32, 48, 64, 128, 256]
const frames = await Promise.all(sizes.map((s) => rounded(s)))
const header = Buffer.alloc(6)
header.writeUInt16LE(0, 0)
header.writeUInt16LE(1, 2)
header.writeUInt16LE(frames.length, 4)
let offset = 6 + frames.length * 16
const entries = frames.map((buf, i) => {
  const e = Buffer.alloc(16)
  e.writeUInt8(sizes[i] === 256 ? 0 : sizes[i], 0)
  e.writeUInt8(sizes[i] === 256 ? 0 : sizes[i], 1)
  e.writeUInt16LE(1, 4)
  e.writeUInt16LE(32, 6)
  e.writeUInt32LE(buf.length, 8)
  e.writeUInt32LE(offset, 12)
  offset += buf.length
  return e
})
writeFileSync('build/icon.ico', Buffer.concat([header, ...entries, ...frames]))
console.log('wrote build/icon.ico')

const res = 'android/app/src/main/res'
const densities = { mdpi: [48, 108], hdpi: [72, 162], xhdpi: [96, 216], xxhdpi: [144, 324], xxxhdpi: [192, 432] }
for (const [d, [legacy, fg]] of Object.entries(densities)) {
  const dir = `${res}/mipmap-${d}`
  mkdirSync(dir, { recursive: true })
  await out(`${dir}/ic_launcher.png`, await rounded(legacy))
  await out(`${dir}/ic_launcher_round.png`, await circled(legacy))
  await out(`${dir}/ic_launcher_foreground.png`, await foreground(fg))
}
writeFileSync(
  `${res}/values/ic_launcher_background.xml`,
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${BLACK.toUpperCase()}</color>\n</resources>\n`,
)
writeFileSync(
  `${res}/values/colors.xml`,
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="colorPrimary">${BLACK.toUpperCase()}</color>\n    <color name="colorPrimaryDark">${BLACK.toUpperCase()}</color>\n    <color name="colorAccent">${CYAN.toUpperCase()}</color>\n</resources>\n`,
)

const splashIcon = await rounded(648)
const splash = await sharp({
  create: { width: 1080, height: 1080, channels: 3, background: BLACK },
})
  .composite([{ input: splashIcon, left: 216, top: 216 }])
  .png()
  .toBuffer()
writeFileSync(`${res}/drawable/splash.png`, splash)
console.log('wrote splash + android icons')
