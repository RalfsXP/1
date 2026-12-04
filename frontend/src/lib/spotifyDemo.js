/*
 * Local demo for /spotify (dev server only, when VITE_SPOTIFY_CLIENT_ID is unset): answers the same Web API paths
 * lib/spotify.js calls, from an in-memory library, so the page (playlists + Stats) can be clicked through without a
 * Spotify account. Changes last until the page reloads. Production builds never include this file
 * (import.meta.env.DEV is false there).
 */

// name, artist, album, release date, length (s), explicit, album type
const SONGS = [
  ['Midnight City', 'M83', 'Hurry Up, We’re Dreaming', '2011-10-14', 243, 0, 'album'],
  ['Dreams', 'Fleetwood Mac', 'Rumours', '1977-02-04', 257, 0, 'album'],
  ['Heat Waves', 'Glass Animals', 'Dreamland', '2020-08-07', 238, 0, 'album'],
  ['Levitating', 'Dua Lipa', 'Future Nostalgia', '2020-03-27', 203, 0, 'album'],
  ['Blinding Lights', 'The Weeknd', 'After Hours', '2020-03-20', 200, 0, 'album'],
  ['Bad Guy', 'Billie Eilish', 'When We All Fall Asleep', '2019-03-29', 194, 0, 'album'],
  ['Riptide', 'Vance Joy', 'Dream Your Life Away', '2014-09-05', 204, 0, 'album'],
  ['Electric Feel', 'MGMT', 'Oracular Spectacular', '2007-10-02', 229, 0, 'album'],
  ['Do I Wanna Know?', 'Arctic Monkeys', 'AM', '2013-09-09', 272, 0, 'album'],
  ['Sunflower', 'Post Malone', 'Spider-Man: Into the Spider-Verse', '2018-10-18', 158, 0, 'single'],
  ['Little Dark Age', 'MGMT', 'Little Dark Age', '2018-02-09', 300, 0, 'album'],
  ['Get Lucky', 'Daft Punk', 'Random Access Memories', '2013-05-17', 369, 0, 'album'],
  ['Mr. Brightside', 'The Killers', 'Hot Fuss', '2004-06-07', 222, 0, 'album'],
  ['Feel It Still', 'Portugal. The Man', 'Woodstock', '2017-06-16', 163, 0, 'album'],
  ['Take On Me', 'a-ha', 'Hunting High and Low', '1985-06-01', 225, 0, 'album'],
  ['Everybody Wants to Rule the World', 'Tears for Fears', 'Songs from the Big Chair', '1985-02-25', 251, 0, 'album'],
  ['Shut Up and Dance', 'Walk the Moon', 'Talking Is Hard', '2014-12-02', 199, 0, 'album'],
  ['Pumped Up Kicks', 'Foster the People', 'Torches', '2011-05-23', 239, 0, 'album'],
  ['Somebody That I Used to Know', 'Gotye', 'Making Mirrors', '2011-08-19', 244, 0, 'album'],
  ['Retrograde', 'James Blake', 'Overgrown', '2013-04-05', 223, 0, 'album'],
  ['Redbone', 'Childish Gambino', 'Awaken, My Love!', '2016-12-02', 326, 1, 'album'],
  ['Nights', 'Frank Ocean', 'Blonde', '2016-08-20', 307, 1, 'album'],
  ['Motion Sickness', 'Phoebe Bridgers', 'Stranger in the Alps', '2017-09-22', 229, 1, 'album'],
  ['Kids', 'MGMT', 'Oracular Spectacular', '2007-10-02', 302, 0, 'album'],
  ['Tame', 'Pixies', 'Doolittle', '1989-04-17', 115, 1, 'album'],
  ['The Less I Know the Better', 'Tame Impala', 'Currents', '2015-07-17', 216, 1, 'album'],
  ['Borderline', 'Tame Impala', 'The Slow Rush', '2020-02-14', 237, 0, 'album'],
  ['Lose Yourself to Dance', 'Daft Punk', 'Random Access Memories', '2013-05-17', 353, 0, 'album'],
  ['Dancing On My Own', 'Robyn', 'Body Talk', '2010-06-01', 287, 0, 'single'],
  ['Running Up That Hill', 'Kate Bush', 'Hounds of Love', '1985-09-16', 300, 0, 'album'],
  ['Bags', 'Clairo', 'Immunity', '2019-08-02', 260, 0, 'album'],
  ['Pink + White', 'Frank Ocean', 'Blonde', '2016-08-20', 184, 0, 'album'],
  ['Ivy', 'Frank Ocean', 'Blonde', '2016-08-20', 249, 1, 'album'],
  ['505', 'Arctic Monkeys', 'Favourite Worst Nightmare', '2007-04-23', 253, 0, 'album'],
  ['Space Song', 'Beach House', 'Depression Cherry', '2015-08-28', 320, 0, 'album'],
  ['Myth', 'Beach House', 'Bloom', '2012-05-15', 258, 0, 'album'],
  ['Breathe Deeper', 'Tame Impala', 'The Slow Rush', '2020-02-14', 372, 0, 'album'],
  ['Sweater Weather', 'The Neighbourhood', 'I Love You.', '2013-04-19', 240, 0, 'album'],
  ['Cigarette Daydreams', 'Cage the Elephant', 'Melophobia', '2013-10-08', 208, 0, 'album'],
  ['Ribs', 'Lorde', 'Pure Heroine', '2013-09-27', 258, 0, 'album'],
]

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-')
const artistObj = (name) => ({ id: `a-${slug(name)}`, name, images: [], external_urls: {} })

const track = ([name, artist, album, date, secs, explicit, type], i) => ({
  type: 'track',
  uri: `spotify:track:demo${i}`,
  id: `demo${i}`,
  name,
  duration_ms: secs * 1000,
  explicit: Boolean(explicit),
  artists: [artistObj(artist)],
  album: { id: `al-${slug(album)}`, name: album, release_date: date, album_type: type, images: [] },
  external_urls: {},
})
const catalogue = SONGS.map(track)
const byUri = new Map(catalogue.map((t) => [t.uri, t]))

const ME = { id: 'demo-user', display_name: 'Demo (local)' }
let nextId = 1
const list = (name, picks, owner = ME.id) => ({ id: `pl${nextId++}`, name, owner: { id: owner }, uris: picks.map((i) => catalogue[i].uri) })
const playlists = [
  list('Road trip', [0, 2, 3, 4, 11, 12, 13, 14, 16, 17, 25, 4]), // Blinding Lights twice, like a real messy playlist
  list('Focus', [19, 21, 22, 34, 35, 36, 30]),
  list('Late night', [1, 8, 20, 21, 31, 32, 33, 37]),
  list('Someone else’s mix', [5, 6, 7], 'someone-else'), // hidden by the page: not yours
]

// Liked Songs, newest first, saved over the last ~20 months.
const DAY = 86400000
let liked = [4, 0, 9, 25, 26, 2, 21, 38, 39, 10, 23, 27, 15, 29, 18, 7, 33, 14, 1, 31].map((i, n) => ({
  uri: catalogue[i].uri,
  added_at: new Date(Date.now() - (n * 31 + (n % 4) * 5) * DAY).toISOString(),
}))

const json = (data, status = 200) =>
  new Response(data === null ? null : JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })

const playlistJson = (p) => ({ id: p.id, name: p.name, owner: p.owner, collaborative: false, images: null, items: { total: p.uris.length }, external_urls: {} })

/** Pages with Spotify-style `next` links. */
function page(items, url) {
  const offset = Number(url.searchParams.get('offset') || 0)
  const limit = Number(url.searchParams.get('limit') || 50)
  const next = offset + limit < items.length ? (url.searchParams.set('offset', String(offset + limit)), url.href) : null
  return { items: items.slice(offset, offset + limit), next, total: items.length }
}

/* Stats: a fixed ranking per time range (the short term drifts away from the long one, so "rising" has something to show). */
const RANKS = {
  short_term: [26, 36, 4, 21, 30, 34, 0, 2, 25, 37, 22, 31, 9, 19, 5],
  medium_term: [4, 21, 26, 0, 2, 25, 31, 36, 8, 12, 33, 20, 9, 3, 11, 14],
  long_term: [4, 0, 21, 8, 12, 2, 33, 11, 14, 1, 15, 20, 3, 13, 31, 25, 24],
}

function topArtists(range) {
  const seen = new Set()
  const out = []
  for (const i of RANKS[range] || RANKS.medium_term) {
    const a = catalogue[i].artists[0]
    if (seen.has(a.id)) continue
    seen.add(a.id)
    out.push(a)
  }
  return out
}

function recent() {
  // 50 plays, newest first, a few minutes apart with a gap overnight.
  const order = [26, 36, 26, 4, 21, 30, 34, 26, 0, 2, 25, 37, 22, 31, 9, 19, 5, 36, 4, 21]
  let at = Date.now() - 6 * 60000
  return Array.from({ length: 50 }, (_, n) => {
    const t = catalogue[order[n % order.length]]
    const item = { track: t, played_at: new Date(at).toISOString() }
    at -= t.duration_ms + (n === 17 ? 9 * 3600000 : n % 7 === 0 ? 40 * 60000 : 20000)
    return item
  })
}

export async function handle(href, { method = 'GET', body } = {}) {
  await new Promise((r) => setTimeout(r, 250)) // feel like a network
  const url = new URL(href)
  const path = url.pathname.replace('/v1', '')

  if (path === '/me') return json(ME)
  if (path === '/me/tracks') return json(page(liked.map((l) => ({ track: byUri.get(l.uri), added_at: l.added_at })), url))
  if (path === '/me/library' && method === 'PUT') {
    const have = new Set(liked.map((l) => l.uri))
    const uris = (url.searchParams.get('uris') || '').split(',').filter((u) => byUri.has(u) && !have.has(u))
    liked = [...uris.map((uri) => ({ uri, added_at: new Date().toISOString() })), ...liked]
    return json(null)
  }
  if (path === '/me/library' && method === 'DELETE') {
    const gone = new Set((url.searchParams.get('uris') || '').split(','))
    liked = liked.filter((l) => !gone.has(l.uri))
    return json(null)
  }
  if (path === '/me/playlists' && method === 'GET') return json(page(playlists.map(playlistJson), url))
  if (path === '/me/playlists' && method === 'POST') {
    const p = list(body.name, [])
    playlists.unshift(p)
    return json(playlistJson(p), 201)
  }
  if (path === '/me/top/artists') return json(page(topArtists(url.searchParams.get('time_range')), url))
  if (path === '/me/top/tracks') return json(page((RANKS[url.searchParams.get('time_range')] || RANKS.medium_term).map((i) => catalogue[i]), url))
  if (path === '/me/player/recently-played') return json({ items: recent(), next: null })

  const m = path.match(/^\/playlists\/([^/]+)\/items$/)
  const p = m && playlists.find((x) => x.id === m[1])
  if (m && !p) return json({ error: { status: 404, message: 'Not found' } }, 404)
  if (p && p.owner.id !== ME.id) return json({ error: { status: 403, message: 'Forbidden' } }, 403)
  if (p && method === 'GET') return json(page(p.uris.map((u) => ({ item: byUri.get(u), added_at: '2026-01-01T00:00:00Z' })), url))
  if (p && method === 'POST') {
    p.uris.push(...body.uris.filter((u) => byUri.has(u)))
    return json({ snapshot_id: 'demo' }, 201)
  }
  if (p && method === 'DELETE') {
    const gone = new Set(body.items.map((i) => i.uri))
    p.uris = p.uris.filter((u) => !gone.has(u))
    return json({ snapshot_id: 'demo' })
  }
  return json({ error: { status: 404, message: 'Not found' } }, 404)
}
