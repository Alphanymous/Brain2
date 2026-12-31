// Brain2 mark: cyan-to-violet ring, overlapping neural orbits, glowing core on deep navy.
// Renders PWA, Electron/Windows (.ico), Android launcher + adaptive icons + splash.
// Run: npm run icons
import sharp from 'sharp'
import { mkdirSync, writeFileSync } from 'node:fs'

const CYAN = '#3ee8ff'
const BLUE = '#5b8cff'
const VIOLET = '#c084fc'
const MAGENTA = '#f0abfc'
const CORE = '#fff8ff'
const BLACK = '#060a12'

const defs = `
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0a1630"/>
      <stop offset="1" stop-color="${BLACK}"/>
    </linearGradient>
    <linearGradient id="ring" x1="0" y1="0.2" x2="1" y2="0.8">
      <stop offset="0" stop-color="${CYAN}"/>
      <stop offset="0.45" stop-color="${BLUE}"/>
      <stop offset="1" stop-color="${VIOLET}"/>
    </linearGradient>
    <radialGradient id="core" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="${CORE}"/>
      <stop offset="0.35" stop-color="${MAGENTA}"/>
      <stop offset="1" stop-color="${VIOLET}" stop-opacity="0"/>
    </radialGradient>
  </defs>`

const orbits = Array.from({ length: 5 }, (_, i) => {
  const rot = i * 36
  return `<ellipse cx="256" cy="256" rx="118" ry="48" transform="rotate(${rot} 256 256)" fill="none" stroke="url(#ring)" stroke-width="3.2" opacity=".78"/>`
}).join('')

const star = (cx, cy, r, fill, opacity = 0.9) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" opacity="${opacity}"/>`

const polar = (deg, r) => {
  const a = (deg * Math.PI) / 180
  return [256 + Math.cos(a) * r, 256 + Math.sin(a) * r]
}

const outerNodes = [200, 245, 290, 335, 20, 65, 110, 155].map((deg, i) => {
  const [x, y] = polar(deg, 102)
  const left = i < 4
  const fill = left ? CYAN : MAGENTA
  const glow = left ? CYAN : VIOLET
  return `${star(x.toFixed(1), y.toFixed(1), 11, glow, 0.28)}${star(x.toFixed(1), y.toFixed(1), 5.5, fill)}`
}).join('')

const innerNodes = [30, 90, 150, 210, 270, 330].map((deg, i) => {
  const [x, y] = polar(deg, 46)
  const fill = i % 2 === 0 ? CYAN : MAGENTA
  return `${star(x.toFixed(1), y.toFixed(1), 7, fill, 0.35)}${star(x.toFixed(1), y.toFixed(1), 3.6, fill)}`
}).join('')

const dust = [
  [148, 128, 1.6, CYAN, 0.55],
  [178, 96, 1.2, VIOLET, 0.45],
  [330, 108, 1.4, MAGENTA, 0.5],
  [368, 168, 1.8, CYAN, 0.4],
  [372, 300, 1.3, VIOLET, 0.45],
  [318, 372, 1.5, CYAN, 0.4],
  [190, 380, 1.2, MAGENTA, 0.45],
  [132, 322, 1.6, CYAN, 0.5],
  [120, 220, 1.1, VIOLET, 0.4],
  [400, 248, 1.3, MAGENTA, 0.35],
  [256, 86, 1.4, CYAN, 0.35],
  [256, 426, 1.2, VIOLET, 0.35],
].map(([x, y, r, c, o]) => star(x, y, r, c, o)).join('')

const art = `
  <circle cx="256" cy="256" r="196" fill="none" stroke="url(#ring)" stroke-width="18"/>
  <g opacity=".95">${orbits}</g>
  ${dust}
  ${outerNodes}
  ${innerNodes}
  <circle cx="256" cy="256" r="34" fill="url(#core)" opacity=".95"/>
  <circle cx="256" cy="256" r="14" fill="${CORE}"/>
  <circle cx="256" cy="256" r="6" fill="#ffffff"/>`

const full = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${defs}<rect width="512" height="512" rx="112" fill="url(#bg)"/>${art}</svg>`
const square = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${defs}<rect width="512" height="512" fill="url(#bg)"/>${art}</svg>`
const round = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${defs}<circle cx="256" cy="256" r="256" fill="url(#bg)"/>${art}</svg>`
const foreground = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${defs}<g transform="translate(256 256) scale(.7) translate(-256 -256)">${art}</g></svg>`

writeFileSync('public/icon.svg', full)

const png = (svg, size) => sharp(Buffer.from(svg), { density: 384 }).resize(size, size).png().toBuffer()
const out = async (file, svg, size) => {
  writeFileSync(file, await png(svg, size))
  console.log('wrote', file)
}

mkdirSync('build', { recursive: true })
mkdirSync('assets', { recursive: true })
await out('public/icon-192.png', full, 192)
await out('public/icon-512.png', full, 512)
await out('public/icon-maskable-512.png', square, 512)
await out('build/icon.png', full, 512)
await out('assets/icon-only.png', full, 1024)

const sizes = [16, 32, 48, 64, 128, 256]
const frames = await Promise.all(sizes.map((s) => png(full, s)))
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
  await out(`${dir}/ic_launcher.png`, full, legacy)
  await out(`${dir}/ic_launcher_round.png`, round, legacy)
  await out(`${dir}/ic_launcher_foreground.png`, foreground, fg)
}
writeFileSync(`${res}/values/ic_launcher_background.xml`, `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${BLACK.toUpperCase()}</color>\n</resources>\n`)
writeFileSync(
  `${res}/values/colors.xml`,
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="colorPrimary">${BLACK.toUpperCase()}</color>\n    <color name="colorPrimaryDark">${BLACK.toUpperCase()}</color>\n    <color name="colorAccent">${CYAN.toUpperCase()}</color>\n</resources>\n`,
)
const splashSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"><rect width="1000" height="1000" fill="${BLACK}"/><g transform="translate(350 350) scale(.6)">${defs}${art}</g></svg>`
writeFileSync(`${res}/drawable/splash.png`, await sharp(Buffer.from(splashSvg), { density: 144 }).resize(1080, 1080).png().toBuffer())
console.log('wrote splash + android icons')
