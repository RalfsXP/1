// Regenerate: cd frontend && npm i --no-save @resvg/resvg-js@2 && node scripts/build-logo.mjs
// Builds every brand asset (v2.2): one plain white "m" on a blurred piece of the day photo (scripts/logo-bg.jpg,
// cut from public/scenes/day-tall.webp with ffmpeg crop + gblur). Same path as components/LogoMark.vue — keep in sync.
import fs from 'node:fs'
import path from 'node:path'
import { Resvg } from '@resvg/resvg-js'

const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..')

/* ---------- The mark: "m" on a 52 × 52 grid, optically centred ---------- */
const BG = `data:image/jpeg;base64,${fs.readFileSync(new URL('./logo-bg.jpg', import.meta.url)).toString('base64')}`
const M = 'M10 39V21a8 8 0 0 1 16 0V39M26 21a8 8 0 0 1 16 0V39'
/** Photo tile with the letter at `scale`; `r` = corner radius (0 = full-bleed, the phone rounds it). */
const tile = (scale, r) =>
  '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 52 52">' +
  `<clipPath id="c"><rect width="52" height="52" rx="${r}"/></clipPath>` +
  `<image xlink:href="${BG}" width="52" height="52" clip-path="url(#c)"/>` +
  `<path d="${M}" transform="translate(26 26) scale(${scale}) translate(-26 -26)" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/></svg>`
const markSvg = tile(0.9, 13)
const favSvg = tile(1, 12)
const appSvg = tile(0.86, 0)

/* ---------- Output ---------- */
const png = (source, size) => new Resvg(source, { fitTo: { mode: 'width', value: size } }).render().asPng()
const write = (rel, data) => {
  const file = path.join(REPO, rel)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, data)
  console.log('wrote', rel, typeof data === 'string' ? `${data.length} chars` : `${data.length} bytes`)
}

// Brand files (README, anything outside the app).
write('frontend/public/brand/mark.svg', markSvg)

// Favicon: the mark on its own (the photo behind it reads on light and dark tab bars).
const fav = favSvg
write('frontend/public/favicon.svg', fav)
write('frontend/public/favicon-32.png', png(fav, 32))

// favicon.ico with PNG-encoded 16/32/48 entries.
const sizes = [16, 32, 48].map((s) => [s, png(fav, s)])
const header = Buffer.alloc(6 + 16 * sizes.length)
header.writeUInt16LE(0, 0)
header.writeUInt16LE(1, 2)
header.writeUInt16LE(sizes.length, 4)
let offset = header.length
sizes.forEach(([s, buf], i) => {
  const o = 6 + i * 16
  header.writeUInt8(s, o)
  header.writeUInt8(s, o + 1)
  header.writeUInt16LE(1, o + 4)
  header.writeUInt16LE(32, o + 6)
  header.writeUInt32LE(buf.length, o + 8)
  header.writeUInt32LE(offset, o + 12)
  offset += buf.length
})
write('frontend/public/favicon.ico', Buffer.concat([header, ...sizes.map(([, b]) => b)]))

// Home-screen icons: the photo full-bleed (iOS/Android round it).
const app = appSvg
write('frontend/public/apple-touch-icon.png', png(app, 180))
write('frontend/public/icon-192.png', png(app, 192))
write('frontend/public/icon-512.png', png(app, 512))

// Email header: the rounded mark, 3× its 64 px display size.
write('frontend/public/email/logo.png', png(markSvg, 192))
