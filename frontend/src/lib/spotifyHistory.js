/*
 * Listening history from Spotify's own data download (v2.1 Stats): the Web API has no play counts or minutes, but
 * spotify.com → Account → Privacy → "Download your data" mails a .zip with every play. This reads that .zip (or the
 * JSON files inside it) in the browser — nothing is uploaded — and keeps only a small summary in localStorage.
 *
 * Two formats:
 *  - Extended streaming history (whole account life): Streaming_History_Audio_*.json (older: endsong_*.json) —
 *    { ts, ms_played, master_metadata_track_name, master_metadata_album_artist_name, spotify_track_uri, skipped, reason_end, … }
 *  - Account data (last year): StreamingHistory_music_*.json (older: StreamingHistory*.json) — { endTime, artistName, trackName, msPlayed }
 * Podcasts/audiobooks are left out. A play counts from 30 s (Spotify's own rule for a stream).
 */

const KEY = 'merkis-spotify-history'
const PLAY_MS = 30000
const TOP = 50

const EXTENDED = /(Streaming_History_Audio_[^/]*|endsong_\d+)\.json$/i
const ACCOUNT = /StreamingHistory(_music)?_?\d*\.json$/i

export function savedHistory() {
  try {
    const h = JSON.parse(localStorage.getItem(KEY))
    return h?.v === 1 ? h : null
  } catch {
    return null
  }
}

export function forgetHistory() {
  localStorage.removeItem(KEY)
}

/* ---------- .zip (no library: central directory + the browser's own deflate) ---------- */

async function unzip(file, wanted) {
  const buf = new Uint8Array(await file.arrayBuffer())
  const view = new DataView(buf.buffer)
  let eocd = -1
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i
      break
    }
  }
  if (eocd < 0) throw new Error('zip')
  const count = view.getUint16(eocd + 10, true)
  let at = view.getUint32(eocd + 16, true)
  const names = new TextDecoder()
  const out = []
  for (let n = 0; n < count && view.getUint32(at, true) === 0x02014b50; n++) {
    const method = view.getUint16(at + 10, true)
    const size = view.getUint32(at + 20, true)
    const nameLen = view.getUint16(at + 28, true)
    const extraLen = view.getUint16(at + 30, true)
    const commentLen = view.getUint16(at + 32, true)
    const local = view.getUint32(at + 42, true)
    const name = names.decode(buf.subarray(at + 46, at + 46 + nameLen))
    at += 46 + nameLen + extraLen + commentLen
    if (!wanted(name)) continue
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true)
    const data = buf.subarray(start, start + size)
    let text
    if (method === 0) text = names.decode(data)
    else if (method === 8) text = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()
    else continue
    out.push({ name, text })
  }
  return out
}

/* ---------- Reading ---------- */

/** Reads the chosen files (.zip and/or .json), returns the summary (also saved) or throws Error('empty'). */
export async function importHistory(files) {
  const wanted = (name) => EXTENDED.test(name) || ACCOUNT.test(name)
  const docs = []
  for (const f of files) {
    if (/\.zip$/i.test(f.name)) docs.push(...(await unzip(f, wanted)))
    else if (/\.json$/i.test(f.name)) docs.push({ name: f.name, text: await f.text() })
  }
  const extended = docs.filter((d) => EXTENDED.test(d.name))
  // A download holds one kind; if both turn up, the extended one covers the other — don't count plays twice.
  const use = extended.length ? extended : docs.filter((d) => ACCOUNT.test(d.name))
  const plays = []
  for (const d of use) {
    let rows
    try {
      rows = JSON.parse(d.text)
    } catch {
      continue
    }
    if (!Array.isArray(rows)) continue
    for (const r of rows) {
      const p = extended.length ? fromExtended(r) : fromAccount(r)
      if (p) plays.push(p)
    }
  }
  if (!plays.length) throw new Error('empty')
  const summary = summarise(plays, extended.length ? 'extended' : 'account')
  localStorage.setItem(KEY, JSON.stringify(summary))
  return summary
}

function fromExtended(r) {
  const track = r.master_metadata_track_name
  const artist = r.master_metadata_album_artist_name
  if (!track || !artist || !r.ts) return null
  return {
    at: Date.parse(r.ts),
    ms: r.ms_played || 0,
    track,
    artist,
    uri: r.spotify_track_uri || null,
    skipped: r.skipped === true || r.reason_end === 'fwdbtn',
  }
}

function fromAccount(r) {
  if (!r.trackName || !r.artistName || !r.endTime) return null
  // "2025-03-01 12:34" in UTC = when the play ended.
  const end = Date.parse(`${r.endTime.replace(' ', 'T')}:00Z`)
  return { at: end - (r.msPlayed || 0), ms: r.msPlayed || 0, track: r.trackName, artist: r.artistName, uri: null, skipped: null }
}

const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

function summarise(plays, kind) {
  plays.sort((a, b) => a.at - b.at)
  const artists = new Map()
  const tracks = new Map()
  const years = {}
  const hours = Array(24).fill(0)
  const weekdays = Array(7).fill(0) // Monday first
  const days = new Map()
  let ms = 0
  let count = 0
  let skips = 0
  let judged = 0

  for (const p of plays) {
    const d = new Date(p.at)
    ms += p.ms
    const counted = p.ms >= PLAY_MS
    if (counted) count++
    if (p.skipped !== null) {
      judged++
      if (p.skipped) skips++
    }
    const a = artists.get(p.artist) || { name: p.artist, ms: 0, plays: 0 }
    a.ms += p.ms
    if (counted) a.plays++
    artists.set(p.artist, a)
    const key = `${p.track}\u0000${p.artist}`
    const t = tracks.get(key) || { name: p.track, artist: p.artist, uri: p.uri, ms: 0, plays: 0 }
    t.ms += p.ms
    if (counted) t.plays++
    tracks.set(key, t)
    years[d.getFullYear()] = (years[d.getFullYear()] || 0) + p.ms
    hours[d.getHours()] += p.ms
    weekdays[(d.getDay() + 6) % 7] += p.ms
    const k = dayKey(d)
    days.set(k, (days.get(k) || 0) + p.ms)
  }

  // Busiest day and the longest run of days in a row with any listening.
  let busiest = null
  for (const [day, dms] of days) if (!busiest || dms > busiest.ms) busiest = { day, ms: dms }
  const sorted = [...days.keys()].sort()
  let streak = { days: 0, from: null, to: null }
  let run = 0
  let runFrom = null
  let prev = null
  for (const day of sorted) {
    const t = Date.parse(`${day}T12:00:00`)
    run = prev !== null && Math.round((t - prev) / 86400000) === 1 ? run + 1 : 1
    if (run === 1) runFrom = day
    if (run > streak.days) streak = { days: run, from: runFrom, to: day }
    prev = t
  }

  const byMs = (a, b) => b.ms - a.ms
  const byPlays = (a, b) => b.plays - a.plays || b.ms - a.ms
  return {
    v: 1,
    kind,
    importedAt: new Date().toISOString(),
    from: new Date(plays[0].at).toISOString(),
    to: new Date(plays.at(-1).at).toISOString(),
    ms,
    plays: count,
    skipRate: judged ? skips / judged : null,
    artistCount: artists.size,
    trackCount: tracks.size,
    days: days.size,
    busiest,
    streak,
    years,
    hours,
    weekdays,
    artists: [...artists.values()].sort(byMs).slice(0, TOP),
    tracks: [...tracks.values()].filter((t) => t.plays).sort(byPlays).slice(0, TOP),
  }
}
