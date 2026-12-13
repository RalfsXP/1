// Regenerate: cd frontend && node scripts/build-splash.mjs   (needs ffmpeg + cwebp)
// The blurred meadow behind the loading spinner (scripts/splash-light|dark.webp): writes a tiny copy into index.html (--bg of
// #boot) and the iPhone launch images, one per screen listed in index.html, in the exact pixels iOS asks for.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const INDEX = path.join(ROOT, 'index.html')
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'splash-'))
const ffmpeg = (from, filter, to) => execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', from, '-vf', filter, to])

let html = fs.readFileSync(INDEX, 'utf8')
const screens = new Set([...html.matchAll(/\/splash\/(\d+x\d+)-/g)].map((m) => m[1]))
fs.mkdirSync(path.join(ROOT, 'public/splash'), { recursive: true })

for (const theme of ['light', 'dark']) {
  const source = path.join(ROOT, `scripts/splash-${theme}.webp`)
  const [png, webp] = [path.join(TMP, 'small.png'), path.join(TMP, 'small.webp')]
  ffmpeg(source, 'scale=72:156', png)
  execFileSync('cwebp', ['-quiet', '-q', '88', png, '-o', webp])
  const uri = `url(data:image/webp;base64,${fs.readFileSync(webp).toString('base64')})`
  html = html.replace(new RegExp(`(/\\*${theme}\\*/--bg:)[^;}]*`), () => `/*${theme}*/--bg:${uri}`)
  for (const screen of screens) {
    const [w, h] = screen.split('x').map((n) => n * 3)
    ffmpeg(source, `scale=${w}:${h}:flags=bicubic,gblur=sigma=12`, path.join(ROOT, `public/splash/${screen}-${theme}.png`))
  }
}
fs.writeFileSync(INDEX, html)
fs.rmSync(TMP, { recursive: true })
