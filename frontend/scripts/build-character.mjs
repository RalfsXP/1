// Regenerate: cd frontend && npm i --no-save @resvg/resvg-js@2 && node scripts/build-character.mjs   (needs ffmpeg + cwebp)
// Cuts scripts/character.webp (the two poses) into the layers BuddyFigure.vue animates, and draws every icon from her face.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Resvg } from '@resvg/resvg-js'

const HERE = path.dirname(new URL(import.meta.url).pathname)
const PUBLIC = path.resolve(HERE, '../public')
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'character-'))

execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(HERE, 'character.webp'), path.join(TMP, 'source.png')])
const SOURCE = `data:image/png;base64,${fs.readFileSync(path.join(TMP, 'source.png')).toString('base64')}`

const render = (svg, width) => new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng()

function write(rel, data) {
  const file = path.join(PUBLIC, rel)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, data)
  console.log('wrote', rel, `${Math.round(data.length / 1024)} kB`)
}

function writeWebp(rel, png, quality = 86) {
  const [from, to] = [path.join(TMP, 'in.png'), path.join(TMP, 'out.webp')]
  fs.writeFileSync(from, png)
  execFileSync('cwebp', ['-quiet', '-q', String(quality), '-alpha_q', '95', '-m', '6', from, '-o', to])
  write(rel, fs.readFileSync(to))
}

/* ---------- Layers: both poses on one 800 × 780 canvas with the neck in the same place ---------- */
const W = 800
const H = 780
const layer = (x, y, clip) =>
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${x} ${y} ${W} ${H}">` +
  `<defs><clipPath id="c"><path d="${clip}"/></clipPath></defs>` +
  `<image xlink:href="${SOURCE}" width="1024" height="1536" clip-path="url(#c)"/></svg>`

// Where the raised forearm ends and the sleeve begins.
const EDGE = 'L318 400L312 450L296 494L278 534L273.5 560L273 610L275 653L282 703L289.5 759'
writeWebp('character/wave-arm.webp', render(layer(85, -21, `M60 260H318${EDGE}H60Z`), W))
writeWebp('character/wave-body.webp', render(layer(85, -21, `M318 0${EDGE}H1024V0Z`), W))
const smile = render(layer(59, 756, 'M0 762H1024V1536H0Z'), W)
writeWebp('character/smile.webp', smile)
const FACE = `data:image/png;base64,${Buffer.from(smile).toString('base64')}`

/* ---------- Icons: her face in front of the meadow ---------- */
/** A square `size` units wide of the source, its corner at x, y; `r` = corner radius as a share of the side. */
const portrait = (x, y, size, r = 0) => {
  const u = (n) => (n * size) / 100
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${x} ${y} ${size} ${size}">` +
    '<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#6fa3ad"/><stop offset="1" stop-color="#cfe0a8"/></linearGradient>' +
    '<linearGradient id="hill" x2="0" y2="1"><stop stop-color="#8fb055"/><stop offset="1" stop-color="#557c33"/></linearGradient>' +
    `<clipPath id="r"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${size * r}"/></clipPath>` +
    '</defs>' +
    `<g clip-path="url(#r)"><rect x="${x}" y="${y}" width="${size}" height="${size}" fill="url(#sky)"/>` +
    `<ellipse cx="${x + u(8)}" cy="${y + u(104)}" rx="${u(58)}" ry="${u(46)}" fill="url(#hill)"/>` +
    `<ellipse cx="${x + u(98)}" cy="${y + u(108)}" rx="${u(52)}" ry="${u(42)}" fill="url(#hill)"/>` +
    `<image xlink:href="${FACE}" x="59" y="756" width="${W}" height="${H}"/></g></svg>`
  )
}
const app = portrait(235, 742, 620)
const small = portrait(318, 838, 420, 0.22) // tab icon: just the face

write('apple-touch-icon.png', render(app, 180))
write('icon-192.png', render(app, 192))
write('icon-512.png', render(app, 512))
write('favicon-32.png', render(small, 32))
write('favicon-96.png', render(small, 96))
writeWebp('brand/logo.webp', render(portrait(245, 748, 600, 0.5), 256))
write('brand/logo.png', render(portrait(235, 742, 620, 0.24), 256))
write('email/logo.png', render(portrait(235, 742, 620, 0.24), 192))

// favicon.ico with PNG-encoded 16/32/48 entries.
const sizes = [16, 32, 48].map((s) => [s, Buffer.from(render(small, s))])
const header = Buffer.alloc(6 + 16 * sizes.length)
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
write('favicon.ico', Buffer.concat([header, ...sizes.map(([, b]) => b)]))

fs.rmSync(TMP, { recursive: true })
