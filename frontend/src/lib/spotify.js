import { ref } from 'vue'

/*
 * Spotify for /spotify (v2.0; Stats v2.1): sign-in + the Web API calls the playlist tool and Stats need, all from the browser.
 *
 * Sign-in = Authorization Code with PKCE (no client secret anywhere); tokens live in this browser's localStorage.
 * Client ID = VITE_SPOTIFY_CLIENT_ID (Vercel → merkis → Environment Variables; not a secret). Redirect URI =
 * <origin>/spotify — register https://merkis.app/spotify (and http://127.0.0.1:5173/spotify for local work;
 * Spotify refuses "localhost") in the Spotify developer dashboard.
 *
 * API as of the February 2026 Development Mode changes: playlists are read/edited via /playlists/{id}/items
 * (entries carry `item`, not `track`), created via POST /me/playlists; only playlists the user owns or
 * collaborates on can be read or edited. Development Mode apps work only for the accounts added in the dashboard
 * (5 users; the app owner needs Premium). Liked Songs: save = PUT /me/library, remove = DELETE /me/library (?uris=,
 * 40 per request; PUT/DELETE /me/tracks were removed). Stats: GET /me/top/{artists|tracks} (time_range short_term ≈ 4
 * weeks, medium_term ≈ 6 months, long_term ≈ 1 year; 50 max, ranked, no play counts) and /me/player/recently-played
 * (last 50 plays). Gone for Dev Mode apps (checked Dec 2026): genres, popularity and followers on artists/tracks,
 * audio features/analysis (403), recommendations (404), related artists and artist top tracks (403).
 */

export const CLIENT_ID = import.meta.env.VITE_SPOTIFY_CLIENT_ID || ''
/** Dev server without a Client ID: a local fake library (lib/spotifyDemo.js) instead of Spotify. Never in builds. */
export const DEMO = import.meta.env.DEV && !CLIENT_ID
const SCOPES = [
  'user-library-read',
  'user-library-modify',
  'playlist-read-private',
  'playlist-read-collaborative',
  'playlist-modify-private',
  'playlist-modify-public',
  'user-top-read', // Stats (v2.1)
  'user-read-recently-played', // Stats (v2.1)
].join(' ')
const STATS_SCOPES = ['user-top-read', 'user-read-recently-played']
const TOKEN_KEY = 'merkis-spotify'
const PKCE_KEY = 'merkis-spotify-pkce'
const ACCOUNTS = 'https://accounts.spotify.com'
const API = 'https://api.spotify.com/v1'

const redirectUri = () => `${location.origin}/spotify`

function readTokens() {
  try {
    return JSON.parse(localStorage.getItem(TOKEN_KEY)) || null
  } catch {
    return null
  }
}

let tokens = readTokens()
/** Signed in to Spotify in this browser. */
export const connected = ref(Boolean(tokens?.refresh_token))

function saveTokens(data) {
  tokens = {
    access_token: data.access_token,
    // Spotify may rotate the refresh token; keep the old one when it doesn't send a new one.
    refresh_token: data.refresh_token || tokens?.refresh_token,
    expires_at: Date.now() + (data.expires_in - 60) * 1000,
    // What the user granted (space-separated). Sign-ins from before v2.1 lack the Stats scopes → Stats asks to reconnect.
    scope: data.scope ?? tokens?.scope ?? '',
  }
  localStorage.setItem(TOKEN_KEY, JSON.stringify(tokens))
  connected.value = true
}

/** The sign-in includes the Stats permissions (top items + recently played). */
export function hasStatsScopes() {
  if (DEMO) return true
  const granted = (tokens?.scope || '').split(' ')
  return STATS_SCOPES.every((s) => granted.includes(s))
}

export function disconnect() {
  tokens = null
  localStorage.removeItem(TOKEN_KEY)
  connected.value = false
}

/* ---------- Sign-in (PKCE) ---------- */

const base64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const randomString = (n) => base64url(crypto.getRandomValues(new Uint8Array(n)))

/** Off to Spotify's consent page; it comes back to /spotify?code=…&state=… */
export async function connect() {
  if (DEMO) return saveTokens({ access_token: 'demo', refresh_token: 'demo', expires_in: 86400, scope: SCOPES })
  const verifier = randomString(48)
  const state = randomString(16)
  const challenge = base64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)))
  localStorage.setItem(PKCE_KEY, JSON.stringify({ verifier, state }))
  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    response_type: 'code',
    redirect_uri: redirectUri(),
    code_challenge_method: 'S256',
    code_challenge: challenge,
    scope: SCOPES,
    state,
  })
  location.assign(`${ACCOUNTS}/authorize?${params}`)
}

async function tokenRequest(body) {
  const res = await fetch(`${ACCOUNTS}/api/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: CLIENT_ID, ...body }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new SpotifyError(res.status, data.error_description || data.error || 'token')
  saveTokens(data)
}

/**
 * Back from Spotify: swap the code for tokens and clean the URL. Returns 'connected', 'denied', 'failed'
 * or null when the URL carries no answer from Spotify.
 */
export async function finishConnect() {
  const params = new URLSearchParams(location.search)
  if (!params.has('code') && !params.has('error')) return null
  history.replaceState(null, '', location.pathname)

  let saved = null
  try {
    saved = JSON.parse(localStorage.getItem(PKCE_KEY))
  } catch {
    // ignore
  }
  localStorage.removeItem(PKCE_KEY)

  if (params.has('error')) return 'denied'
  if (!saved || saved.state !== params.get('state')) return 'failed'
  try {
    await tokenRequest({
      grant_type: 'authorization_code',
      code: params.get('code'),
      redirect_uri: redirectUri(),
      code_verifier: saved.verifier,
    })
    return 'connected'
  } catch {
    return 'failed'
  }
}

async function accessToken() {
  if (!tokens?.refresh_token) throw new SpotifyError(401, 'not connected')
  if (Date.now() >= tokens.expires_at) {
    try {
      await tokenRequest({ grant_type: 'refresh_token', refresh_token: tokens.refresh_token })
    } catch (e) {
      // Revoked or expired for good: start over.
      if (e.status === 400 || e.status === 401) disconnect()
      throw e
    }
  }
  return tokens.access_token
}

/* ---------- Web API ---------- */

export class SpotifyError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** One Web API call: refreshes an expired token once, waits out a 429 (Retry-After) up to three times. */
async function call(pathOrUrl, { method = 'GET', body } = {}, attempt = 0) {
  const url = pathOrUrl.startsWith('https://') ? pathOrUrl : API + pathOrUrl
  const res = DEMO
    ? await (await import('./spotifyDemo.js')).handle(url, { method, body })
    : await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${await accessToken()}`,
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      })
  if (res.status === 401 && attempt === 0) {
    tokens.expires_at = 0
    return call(pathOrUrl, { method, body }, attempt + 1)
  }
  if (res.status === 429 && attempt < 3) {
    await sleep(Math.min(Number(res.headers.get('Retry-After')) || 2, 10) * 1000)
    return call(pathOrUrl, { method, body }, attempt + 1)
  }
  if (res.status === 204) return null
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new SpotifyError(res.status, data?.error?.message || `HTTP ${res.status}`)
  return data
}

/** Follows `next` links, handing each page's items to onPage (so long lists show while they load). */
async function paged(path, onPage) {
  let next = path
  const all = []
  while (next) {
    const page = await call(next)
    all.push(...page.items)
    onPage?.(all)
    next = page.next
  }
  return all
}

/** The smallest image at least `min` px wide (else the biggest). Spotify sends `images: null` for a playlist without a cover. */
function smallestCover(images, min = 64) {
  const sorted = [...(images || [])].sort((a, b) => (a.width || 0) - (b.width || 0))
  return (sorted.find((i) => (i.width || 0) >= min) || sorted.at(-1))?.url || null
}

/** A track as the page uses it; null for local files, episodes and removed tracks. */
function toTrack(t, addedAt = null) {
  if (!t || t.type !== 'track' || t.is_local || !t.uri) return null
  return {
    uri: t.uri,
    id: t.id,
    name: t.name,
    artists: (t.artists || []).map((a) => a.name).join(', '),
    artistList: (t.artists || []).map((a) => ({ id: a.id, name: a.name })),
    album: t.album?.name || '',
    albumId: t.album?.id || null,
    albumType: t.album?.album_type || null, // album | single | compilation
    released: t.album?.release_date || '', // YYYY, YYYY-MM or YYYY-MM-DD
    year: (t.album?.release_date || '').slice(0, 4),
    ms: t.duration_ms || 0,
    explicit: Boolean(t.explicit),
    cover: smallestCover(t.album?.images),
    addedAt,
    url: t.external_urls?.spotify || null,
  }
}

const toArtist = (a) => ({
  id: a.id,
  name: a.name,
  image: smallestCover(a.images, 160),
  url: a.external_urls?.spotify || null,
})

export const me = () => call('/me')

/** How many songs are in Liked Songs (one small request). */
export async function likedCount() {
  return (await call('/me/tracks?limit=1')).total ?? null
}

/** Liked Songs, newest first. */
export async function likedTracks(onPage) {
  const items = await paged('/me/tracks?limit=50', (all) => onPage?.(all.map((i) => toTrack(i.track, i.added_at)).filter(Boolean)))
  return items.map((i) => toTrack(i.track, i.added_at)).filter(Boolean)
}

/** Playlists the user owns or collaborates on (the only ones Spotify lets this app read and edit). */
export async function myPlaylists(userId) {
  const all = await paged('/me/playlists?limit=50')
  return all
    .filter((p) => p && (p.owner?.id === userId || p.collaborative))
    .map((p) => ({
      id: p.id,
      name: p.name,
      cover: smallestCover(p.images),
      count: p.items?.total ?? p.tracks?.total ?? null,
      url: p.external_urls?.spotify || null,
    }))
}

/** A playlist's songs in playlist order (entries carry `item` since Feb 2026; `track` kept as a fallback). */
export async function playlistTracks(id, onPage) {
  const map = (all) => all.map((i) => toTrack(i.item ?? i.track, i.added_at)).filter(Boolean)
  const items = await paged(`/playlists/${id}/items?limit=50`, (all) => onPage?.(map(all)))
  return map(items)
}

export async function createPlaylist(name) {
  const p = await call('/me/playlists', { method: 'POST', body: { name, public: false } })
  return { id: p.id, name: p.name, cover: null, count: 0, url: p.external_urls?.spotify || null }
}

const chunks = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n))

/** Appends songs, 100 per request (Spotify's limit). */
export async function addToPlaylist(id, uris) {
  for (const part of chunks(uris, 100)) await call(`/playlists/${id}/items`, { method: 'POST', body: { uris: part } })
}

/** Removes songs (every copy of each), 100 per request. */
export async function removeFromPlaylist(id, uris) {
  for (const part of chunks(uris, 100)) {
    await call(`/playlists/${id}/items`, { method: 'DELETE', body: { items: part.map((uri) => ({ uri })) } })
  }
}

/** Saves songs to Liked Songs, 40 per request (Spotify's limit for PUT /me/library). */
export async function saveToLiked(uris) {
  for (const part of chunks(uris, 40)) await call(`/me/library?${new URLSearchParams({ uris: part.join(',') })}`, { method: 'PUT' })
}

/** Takes songs out of Liked Songs, 40 per request. */
export async function removeFromLiked(uris) {
  for (const part of chunks(uris, 40)) await call(`/me/library?${new URLSearchParams({ uris: part.join(',') })}`, { method: 'DELETE' })
}

/* ---------- Stats (v2.1) ---------- */

/** Top artists or songs for a time range (short_term | medium_term | long_term), best first, up to 50. */
export async function top(type, range) {
  const data = await call(`/me/top/${type}?${new URLSearchParams({ time_range: range, limit: '50' })}`)
  return (data.items || []).map((x) => (type === 'artists' ? toArtist(x) : toTrack(x))).filter(Boolean)
}

/** The last 50 plays, newest first, each with `playedAt` (ISO). */
export async function recentlyPlayed() {
  const data = await call('/me/player/recently-played?limit=50')
  return (data.items || []).map((i) => {
    const t = toTrack(i.track)
    return t && { ...t, playedAt: i.played_at }
  }).filter(Boolean)
}
