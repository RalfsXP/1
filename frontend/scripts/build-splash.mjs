// Regenerate: cd frontend && npm i --no-save @resvg/resvg-js@2 && node scripts/build-splash.mjs
// iPhone launch images = the first frame of the opening animation (index.html #boot: sky + both hill layers, without her).
// Scene, colours and sizes are read from index.html. iOS needs the exact pixel size of each screen.
import fs from 'node:fs'
import path from 'node:path'
import { Resvg } from '@resvg/resvg-js'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')

const vars = (block) => Object.fromEntries([...block.matchAll(/--(\w+):([^;}]+)/g)].map((m) => [m[1], m[2]]))
const light = vars(html.match(/\n\s*#boot\{([\s\S]*?)--girl/)[1])
const dark = { ...light, ...vars(html.match(/data-theme=dark\] #boot\{(.*?)\}/)[1]) }
const layers = [...html.matchAll(/<svg viewBox="0 0 1600 260" data-splash>([\s\S]*?)<\/svg>/g)].map((m) => m[1]).join('')
const screens = new Set([...html.matchAll(/\/splash\/(\d+)x(\d+)-/g)].map((m) => `${m[1]}x${m[2]}`))

const SCALE = 380 / 260 // #boot svg: 380px high
fs.mkdirSync(path.join(ROOT, 'public/splash'), { recursive: true })
for (const screen of screens) {
  const [w, h] = screen.split('x').map(Number)
  for (const [theme, colors] of Object.entries({ light, dark })) {
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${w} ${h}">` +
      '<linearGradient id="sky" x2="0" y2="1"><stop style="stop-color:var(--sky1)"/><stop offset=".55" style="stop-color:var(--sky2)"/><stop offset=".82" style="stop-color:var(--sky3)"/></linearGradient>' +
      `<rect width="${w}" height="${h}" fill="url(#sky)"/>` +
      `<g transform="translate(${w / 2 - 800 * SCALE} ${h - 380}) scale(${SCALE})">${layers}</g></svg>`
    const png = new Resvg(svg.replace(/var\(--(\w+)\)/g, (_, name) => colors[name]), { fitTo: { mode: 'width', value: w * 3 } }).render().asPng()
    fs.writeFileSync(path.join(ROOT, `public/splash/${screen}-${theme}.png`), png)
    console.log(`${screen}-${theme}`, `${Math.round(png.length / 1024)} kB`)
  }
}
