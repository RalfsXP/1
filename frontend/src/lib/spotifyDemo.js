/*
 * Local demo for /spotify (dev server only, when VITE_SPOTIFY_CLIENT_ID is unset): answers the same Web API paths
 * lib/spotify.js calls, from an in-memory library, so the page can be clicked through without a Spotify account.
 * Changes last until the page reloads. Production builds never include this file (import.meta.env.DEV is false there).
 */

const SONGS = [
  ['Midnight City', 'M83', 'Hurry Up, We’re Dreaming'],
  ['Dreams', 'Fleetwood Mac', 'Rumours'],
  ['Heat Waves', 'Glass Animals', 'Dreamland'],
  ['Levitating', 'Dua Lipa', 'Future Nostalgia'],
  ['Blinding Lights', 'The Weeknd', 'After Hours'],
  ['Bad Guy', 'Billie Eilish', 'When We All Fall Asleep'],
  ['Riptide', 'Vance Joy', 'Dream Your Life Away'],
  ['Electric Feel', 'MGMT', 'Oracular Spectacular'],
  ['Do I Wanna Know?', 'Arctic Monkeys', 'AM'],
  ['Sunflower', 'Post Malone', 'Spider-Man: Into the Spider-Verse'],
  ['Little Dark Age', 'MGMT', 'Little Dark Age'],
  ['Get Lucky', 'Daft Punk', 'Random Access Memories'],
  ['Mr. Brightside', 'The Killers', 'Hot Fuss'],
  ['Feel It Still', 'Portugal. The Man', 'Woodstock'],
  ['Take On Me', 'a-ha', 'Hunting High and Low'],
  ['Everybody Wants to Rule the World', 'Tears for Fears', 'Songs from the Big Chair'],
  ['Shut Up and Dance', 'Walk the Moon', 'Talking Is Hard'],
  ['Pumped Up Kicks', 'Foster the People', 'Torches'],
  ['Somebody That I Used to Know', 'Gotye', 'Making Mirrors'],
  ['Retrograde', 'James Blake', 'Overgrown'],
  ['Redbone', 'Childish Gambino', 'Awaken, My Love!'],
  ['Nights', 'Frank Ocean', 'Blonde'],
  ['Motion Sickness', 'Phoebe Bridgers', 'Stranger in the Alps'],
  ['Kids', 'MGMT', 'Oracular Spectacular'],
  ['Tame', 'Pixies', 'Doolittle'],
  ['The Less I Know the Better', 'Tame Impala', 'Currents'],
  ['Borderline', 'Tame Impala', 'The Slow Rush'],
  ['Lose Yourself to Dance', 'Daft Punk', 'Random Access Memories'],
  ['Dancing On My Own', 'Robyn', 'Body Talk'],
  ['Running Up That Hill', 'Kate Bush', 'Hounds of Love'],
  ['Bags', 'Clairo', 'Immunity'],
  ['Pink + White', 'Frank Ocean', 'Blonde'],
  ['Ivy', 'Frank Ocean', 'Blonde'],
  ['505', 'Arctic Monkeys', 'Favourite Worst Nightmare'],
  ['Space Song', 'Beach House', 'Depression Cherry'],
  ['Myth', 'Beach House', 'Bloom'],
  ['Breathe Deeper', 'Tame Impala', 'The Slow Rush'],
  ['Sweater Weather', 'The Neighbourhood', 'I Love You.'],
  ['Cigarette Daydreams', 'Cage the Elephant', 'Melophobia'],
  ['Ribs', 'Lorde', 'Pure Heroine'],
]

const track = ([name, artist, album], i) => ({
  type: 'track',
  uri: `spotify:track:demo${i}`,
  id: `demo${i}`,
  name,
  artists: [{ name: artist }],
  album: { name: album, release_date: '2020-01-01', images: [] },
  external_urls: {},
})
const catalogue = SONGS.map(track)
const byUri = new Map(catalogue.map((t) => [t.uri, t]))

const ME = { id: 'demo-user', display_name: 'Demo (local)' }
let nextId = 1
const list = (name, picks, owner = ME.id) => ({ id: `pl${nextId++}`, name, owner: { id: owner }, uris: picks.map((i) => catalogue[i].uri) })
const playlists = [
  list('Road trip', [0, 2, 3, 4, 11, 12, 13, 14, 16, 17, 25]),
  list('Focus', [19, 21, 22, 34, 35, 36, 30]),
  list('Late night', [1, 8, 20, 21, 31, 32, 33, 37]),
  list('Someone else’s mix', [5, 6, 7], 'someone-else'), // hidden by the page: not yours
]
let liked = [4, 0, 9, 25, 26, 2, 21, 38, 39, 10, 23, 27].map((i) => catalogue[i].uri)

const json = (data, status = 200) =>
  new Response(data === null ? null : JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })

const playlistJson = (p) => ({ id: p.id, name: p.name, owner: p.owner, collaborative: false, images: [], items: { total: p.uris.length }, external_urls: {} })

/** Pages of 50 with Spotify-style `next` links. */
function page(items, url) {
  const offset = Number(url.searchParams.get('offset') || 0)
  const limit = Number(url.searchParams.get('limit') || 50)
  const next = offset + limit < items.length ? (url.searchParams.set('offset', String(offset + limit)), url.href) : null
  return { items: items.slice(offset, offset + limit), next, total: items.length }
}

export async function handle(href, { method = 'GET', body } = {}) {
  await new Promise((r) => setTimeout(r, 250)) // feel like a network
  const url = new URL(href)
  const path = url.pathname.replace('/v1', '')

  if (path === '/me') return json(ME)
  if (path === '/me/tracks') return json(page(liked.map((u) => ({ track: byUri.get(u), added_at: '2026-01-01T00:00:00Z' })), url))
  if (path === '/me/library' && method === 'PUT') {
    const uris = (url.searchParams.get('uris') || '').split(',').filter((u) => byUri.has(u) && !liked.includes(u))
    liked = [...uris, ...liked]
    return json(null)
  }
  if (path === '/me/playlists' && method === 'GET') return json(page(playlists.map(playlistJson), url))
  if (path === '/me/playlists' && method === 'POST') {
    const p = list(body.name, [])
    playlists.unshift(p)
    return json(playlistJson(p), 201)
  }
  if (path === '/search') {
    const words = (url.searchParams.get('q') || '').toLowerCase().split(/\s+/).filter(Boolean)
    const hits = catalogue.filter((t) => words.every((w) => `${t.name} ${t.artists[0].name} ${t.album.name}`.toLowerCase().includes(w)))
    const offset = Number(url.searchParams.get('offset') || 0)
    return json({ tracks: { items: hits.slice(offset, offset + 10), next: offset + 10 < hits.length ? 'more' : null } })
  }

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
