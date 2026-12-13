<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import {
  ArrowTrendingDownIcon,
  ArrowTrendingUpIcon,
  ChartBarIcon,
  MusicalNoteIcon,
  UserIcon,
} from '@heroicons/vue/24/outline'
import CountUp from '@/components/CountUp.vue'
import Expand from '@/components/Expand.vue'
import Fold from '@/components/Fold.vue'
import StatColumns from '@/components/StatColumns.vue'
import { vReveal, vSlidePill } from '@/lib/directives'
import { locale, t } from '@/lib/i18n'
import { intl } from '@/lib/intl'
import * as spotify from '@/lib/spotify'
import { forgetHistory, importHistory, savedHistory } from '@/lib/spotifyHistory'

/*
 * /spotify → Stats (v2.1): everything Spotify's Web API still allows for a Development Mode app, plus the user's own
 * data download for real play counts.
 *  - Top artists / songs for 4 weeks · 6 months · 1 year (ranked, no counts) and who is rising or fading (4 weeks vs 1 year).
 *  - Recently played: the last 50 plays (minutes, artists, hour of day, list).
 *  - Your library: Liked Songs + your playlists (counts, hours, most saved artists, decades, liked per month, facts).
 *  - Full listening history: Spotify's "Download your data" .zip, read in the browser (lib/spotifyHistory.js).
 * Genres, popularity, moods/audio features and recommendations are gone from the API, so none of that is shown.
 */
const props = defineProps({
  /** (onStep(name)) → { liked: tracks, lists: [{ id, name, tracks }] } — SpotifyView loads (and caches) them. */
  loadLibrary: { type: Function, required: true },
})
const emit = defineEmits(['error'])

const scoped = spotify.hasStatsScopes()
const fmt = (n) => intl(Intl.NumberFormat, locale.value).format(n)
const pct = (x) => intl(Intl.NumberFormat, locale.value, { style: 'percent', maximumFractionDigits: 0 }).format(x)
const hours = (ms) => Math.round(ms / 3600000)
const minutes = (ms) => Math.round(ms / 60000)
const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.round((ms % 60000) / 1000)).padStart(2, '0')}`
// 'YYYY-MM-DD' (a local day from the history) is read as noon local time, not UTC midnight.
const date = (iso) =>
  intl(Intl.DateTimeFormat, locale.value, { day: 'numeric', month: 'short', year: 'numeric' }).format(
    new Date(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T12:00:00` : iso),
  )
const link = (url) => (url ? { href: url, target: '_blank', rel: 'noopener' } : {})
const mainArtist = (s) => s.artistList?.[0]?.name || s.artists

function ago(iso) {
  const rtf = intl(Intl.RelativeTimeFormat, locale.value, { numeric: 'auto' })
  const mins = Math.round((Date.now() - Date.parse(iso)) / 60000)
  if (mins < 60) return rtf.format(-mins, 'minute')
  if (mins < 60 * 24) return rtf.format(-Math.round(mins / 60), 'hour')
  return rtf.format(-Math.round(mins / 1440), 'day')
}

/* ---------- Top artists & songs ---------- */
const RANGES = [
  { key: 'short_term', label: 'stats.short' },
  { key: 'medium_term', label: 'stats.medium' },
  { key: 'long_term', label: 'stats.long' },
]
const RANGE_KEY = 'merkis-spotify-range'
const range = ref(RANGES.some((r) => r.key === localStorage.getItem(RANGE_KEY)) ? localStorage.getItem(RANGE_KEY) : 'medium_term')
const tops = ref({}) // range → { artists, tracks }

async function loadTop(r) {
  if (tops.value[r]) return
  try {
    const [artists, tracks] = await Promise.all([spotify.top('artists', r), spotify.top('tracks', r)])
    tops.value = { ...tops.value, [r]: { artists, tracks } }
  } catch (e) {
    emit('error', e)
  }
}

watch(range, (r) => {
  localStorage.setItem(RANGE_KEY, r)
  loadTop(r)
})

const current = computed(() => tops.value[range.value])
const topArtist = computed(() => current.value?.artists[0])
const nextArtists = computed(() => current.value?.artists.slice(1, 10) || [])
const restArtists = computed(() => current.value?.artists.slice(10) || [])
const topSongs = computed(() => current.value?.tracks.slice(0, 10) || [])
const restSongs = computed(() => current.value?.tracks.slice(10) || [])

/** The artist with the most of your top songs (shown when it is at least 3). */
const leader = computed(() => {
  const counts = new Map()
  for (const s of current.value?.tracks || []) counts.set(mainArtist(s), (counts.get(mainArtist(s)) || 0) + 1)
  const [name, n] = [...counts].sort((a, b) => b[1] - a[1])[0] || []
  return n >= 3 ? { name, n, of: current.value.tracks.length } : null
})

/** Lately (4 weeks) against the past year: who climbed in, who dropped out. */
const moves = computed(() => {
  const s = tops.value.short_term
  const l = tops.value.long_term
  if (!s || !l) return null
  const longRank = new Map(l.artists.map((a, i) => [a.id, i]))
  const shortRank = new Map(s.artists.map((a, i) => [a.id, i]))
  const rising = s.artists.slice(0, 20).filter((a, i) => !longRank.has(a.id) || longRank.get(a.id) - i >= 10).slice(0, 8)
  const fading = l.artists.slice(0, 20).filter((a, i) => !shortRank.has(a.id) || shortRank.get(a.id) - i >= 15).slice(0, 8)
  const longSongs = new Set(l.tracks.map((x) => x.uri))
  const newSongs = s.tracks.filter((x) => !longSongs.has(x.uri)).length
  return rising.length || fading.length || newSongs ? { rising, fading, newSongs, of: s.tracks.length } : null
})

/* ---------- Recently played ---------- */
const recent = ref(null)

async function loadRecent() {
  try {
    recent.value = await spotify.recentlyPlayed()
  } catch (e) {
    emit('error', e)
  }
}

const recentStats = computed(() => {
  const list = recent.value
  if (!list?.length) return null
  const byArtist = new Map()
  const hoursOf = Array(24).fill(0)
  for (const s of list) {
    byArtist.set(mainArtist(s), (byArtist.get(mainArtist(s)) || 0) + 1)
    hoursOf[new Date(s.playedAt).getHours()]++
  }
  const [topName, topN] = [...byArtist].sort((a, b) => b[1] - a[1])[0]
  return {
    minutes: minutes(list.reduce((sum, s) => sum + s.ms, 0)),
    artists: byArtist.size,
    since: list.at(-1).playedAt,
    top: { name: topName, n: topN },
    hours: hourItems(hoursOf, (n) => t(n === 1 ? 'stats.playsOne' : 'stats.plays', { n })),
  }
})

const nowHour = new Date().getHours()

function hourItems(values, tipOf) {
  return values.map((v, h) => ({
    key: h,
    label: h % 6 === 0 ? String(h).padStart(2, '0') : '',
    value: v,
    tip: `${String(h).padStart(2, '0')}:00 · ${tipOf(v)}`,
  }))
}

/* ---------- Your library (Liked Songs + your playlists) ---------- */
const lib = ref(null)
const libStep = ref('')
const libLoading = ref(false)

async function loadLibrary() {
  libLoading.value = true
  try {
    const { liked, lists } = await props.loadLibrary((name) => (libStep.value = name))
    lib.value = summariseLibrary(liked, lists)
  } catch (e) {
    emit('error', e)
  } finally {
    libLoading.value = false
  }
}

function summariseLibrary(liked, lists) {
  const all = new Map()
  for (const s of liked) all.set(s.uri, s)
  const listsWith = new Map() // uri → how many of your playlists have it
  let doubles = 0
  for (const l of lists) {
    const seen = new Set()
    for (const s of l.tracks) {
      if (!all.has(s.uri)) all.set(s.uri, s)
      if (seen.has(s.uri)) doubles++
      else listsWith.set(s.uri, (listsWith.get(s.uri) || 0) + 1)
      seen.add(s.uri)
    }
  }
  const songs = [...all.values()]
  const n = songs.length
  if (!n) return { n: 0 }

  const artistSongs = new Map()
  const albums = new Set()
  let ms = 0
  let explicit = 0
  let singles = 0
  const decades = new Map()
  for (const s of songs) {
    ms += s.ms
    if (s.explicit) explicit++
    if (s.albumType === 'single') singles++
    if (s.albumId) albums.add(s.albumId)
    for (const a of s.artistList || []) artistSongs.set(a.name, (artistSongs.get(a.name) || 0) + 1)
    const y = Number(s.year)
    if (y) decades.set(Math.floor(y / 10) * 10, (decades.get(Math.floor(y / 10) * 10) || 0) + 1)
  }
  const timed = songs.filter((s) => s.ms > 0).sort((a, b) => a.ms - b.ms)
  const dated = songs.filter((s) => s.released).sort((a, b) => a.released.localeCompare(b.released))
  const topArtists = [...artistSongs].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([name, count]) => ({ name, count }))

  // Decades from the oldest to now, gaps included (so the shape is honest).
  const decadeKeys = [...decades.keys()]
  const firstDecade = Math.min(...decadeKeys)
  const lastDecade = Math.max(...decadeKeys)
  const decadeItems = []
  for (let d = firstDecade; d <= lastDecade; d += 10) {
    const v = decades.get(d) || 0
    decadeItems.push({ key: d, label: `${String(d).slice(2)}s`, value: v, tip: `${d}s · ${t(v === 1 ? 'spotify.song' : 'spotify.songs', { n: fmt(v) })}` })
  }

  // Liked per month, the last 12 months.
  const months = []
  const today = new Date()
  for (let i = 11; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1)
    months.push({ key: `${d.getFullYear()}-${d.getMonth()}`, y: d.getFullYear(), m: d.getMonth(), value: 0 })
  }
  const monthIndex = new Map(months.map((m, i) => [m.key, i]))
  for (const s of liked) {
    if (!s.addedAt) continue
    const d = new Date(s.addedAt)
    const i = monthIndex.get(`${d.getFullYear()}-${d.getMonth()}`)
    if (i !== undefined) months[i].value++
  }
  const short = t('common.monthsShort')
  const long = t('common.months')
  const likedMonths = months.map((m, i) => ({
    key: m.key,
    label: i % 3 === 2 ? short[m.m] : '',
    value: m.value,
    tip: `${long[m.m]} ${m.y} · ${t(m.value === 1 ? 'spotify.song' : 'spotify.songs', { n: m.value })}`,
  }))
  const firstLiked = liked.filter((s) => s.addedAt).at(-1) || null

  return {
    n,
    ms,
    artists: artistSongs.size,
    albums: albums.size,
    playlists: lists.length,
    likedCount: liked.length,
    topArtists,
    decadeItems,
    thisDecade: Math.floor(today.getFullYear() / 10) * 10,
    likedMonths,
    likedYear: months.reduce((sum, m) => sum + m.value, 0),
    thisMonth: months.at(-1).key,
    firstLiked,
    explicit: explicit / n,
    singles: singles / n,
    average: ms / n,
    shortest: timed[0],
    longest: timed.at(-1),
    oldest: dated[0],
    newest: dated.at(-1),
    inSeveral: [...listsWith.values()].filter((c) => c > 1).length,
    doubles,
  }
}

/* ---------- Full listening history (the user's own data download) ---------- */
const history = ref(savedHistory())
const reading = ref(false)
const historyError = ref('')

async function onFiles(e) {
  const files = [...e.target.files]
  e.target.value = ''
  if (!files.length) return
  reading.value = true
  historyError.value = ''
  try {
    history.value = await importHistory(files)
  } catch (err) {
    historyError.value = t(err?.message === 'empty' ? 'stats.historyEmpty' : 'stats.historyFailed')
  } finally {
    reading.value = false
  }
}

function forget() {
  forgetHistory()
  history.value = null
}

const hist = computed(() => {
  const h = history.value
  if (!h) return null
  const hourTip = (v) => t('stats.hoursN', { n: fmt(hours(v)) })
  const years = Object.keys(h.years).map(Number).sort()
  const thisYear = new Date().getFullYear()
  const days = t('common.weekdaysShort')
  const longDays = t('common.weekdays')
  return {
    ...h,
    hoursTotal: hours(h.ms),
    topArtists: h.artists.slice(0, 10),
    restArtists: h.artists.slice(10),
    topTracks: h.tracks.slice(0, 10),
    restTracks: h.tracks.slice(10),
    maxArtistMs: h.artists[0]?.ms || 1,
    yearItems: years.map((y) => ({ key: y, label: years.length > 8 ? `’${String(y).slice(2)}` : String(y), value: h.years[y], tip: `${y} · ${hourTip(h.years[y])}` })),
    thisYear,
    hourItems: hourItems(h.hours, hourTip),
    weekdayItems: h.weekdays.map((v, i) => ({ key: i, label: days[i], value: v, tip: `${longDays[i]} · ${hourTip(v)}` })),
    today: (new Date().getDay() + 6) % 7,
  }
})

onMounted(() => {
  if (scoped) {
    loadTop(range.value)
    // Rising / fading compares the 4-week list with the 1-year one.
    loadTop('short_term')
    loadTop('long_term')
    loadRecent()
  }
  loadLibrary()
})
</script>

<template>
  <div class="stats">
    <!-- Sign-ins from before v2.1 lack the two Stats permissions. -->
    <section v-if="!scoped" class="card ask rise">
      <span class="ask-icon"><ChartBarIcon aria-hidden="true" /></span>
      <p class="page-sub">{{ $t('stats.needScopes') }}</p>
      <button type="button" class="btn btn-primary" @click="spotify.connect()">{{ $t('stats.reconnect') }}</button>
    </section>

    <template v-else>
      <div v-slide-pill class="segmented outline rise" role="group" :aria-label="$t('stats.range')">
        <button v-for="r in RANGES" :key="r.key" type="button" :aria-pressed="range === r.key" @click="range = r.key">
          {{ $t(r.label) }}
        </button>
      </div>

      <!-- Top artists -->
      <section class="card rise">
        <h2 class="card-title">{{ $t('stats.topArtists') }}</h2>
        <p v-if="!current" class="quiet">{{ $t('spotify.loading') }}</p>
        <p v-else-if="!current.artists.length" class="empty-state">{{ $t('stats.noTop') }}</p>
        <div v-else :key="range" class="top-block">
          <component :is="topArtist.url ? 'a' : 'div'" class="hero" v-bind="link(topArtist.url)">
            <span class="pic big">
              <img v-if="topArtist.image" :src="topArtist.image" alt="" />
              <UserIcon v-else aria-hidden="true" />
            </span>
            <span class="hero-text">
              <span class="chip">#1</span>
              <strong>{{ topArtist.name }}</strong>
            </span>
          </component>
          <ol v-if="nextArtists.length" class="artist-grid stagger">
            <li v-for="(a, i) in nextArtists" :key="a.id">
              <component :is="a.url ? 'a' : 'div'" class="artist" v-bind="link(a.url)">
                <span class="pic">
                  <img v-if="a.image" :src="a.image" alt="" loading="lazy" />
                  <UserIcon v-else aria-hidden="true" />
                  <span class="badge">{{ i + 2 }}</span>
                </span>
                <span class="artist-name">{{ a.name }}</span>
              </component>
            </li>
          </ol>
          <Fold v-if="restArtists.length">
            <template #summary>{{ $t('stats.allN', { n: current.artists.length }) }}</template>
            <ol class="rows">
              <li v-for="(a, i) in restArtists" :key="a.id">
                <component :is="a.url ? 'a' : 'div'" class="row" v-bind="link(a.url)">
                  <span class="rank-n">{{ i + 11 }}</span>
                  <span class="pic small">
                    <img v-if="a.image" :src="a.image" alt="" loading="lazy" />
                    <UserIcon v-else aria-hidden="true" />
                  </span>
                  <span class="meta"><strong>{{ a.name }}</strong></span>
                </component>
              </li>
            </ol>
          </Fold>
        </div>
      </section>

      <!-- Top songs -->
      <section class="card rise">
        <div class="card-head">
          <h2 class="card-title">{{ $t('stats.topSongs') }}</h2>
        </div>
        <p v-if="!current" class="quiet">{{ $t('spotify.loading') }}</p>
        <p v-else-if="!current.tracks.length" class="empty-state">{{ $t('stats.noTop') }}</p>
        <div v-else :key="range" class="top-block">
          <p v-if="leader" class="lead">{{ $t('stats.leader', leader) }}</p>
          <ol class="rows stagger">
            <li v-for="(s, i) in topSongs" :key="s.uri">
              <component :is="s.url ? 'a' : 'div'" class="row" v-bind="link(s.url)">
                <span class="rank-n" :class="{ first: i === 0 }">{{ i + 1 }}</span>
                <span class="cover">
                  <img v-if="s.cover" :src="s.cover" alt="" loading="lazy" />
                  <MusicalNoteIcon v-else aria-hidden="true" />
                </span>
                <span class="meta">
                  <strong>{{ s.name }}</strong>
                  <span>{{ s.artists }}</span>
                </span>
              </component>
            </li>
          </ol>
          <Fold v-if="restSongs.length">
            <template #summary>{{ $t('stats.allN', { n: current.tracks.length }) }}</template>
            <ol class="rows">
              <li v-for="(s, i) in restSongs" :key="s.uri">
                <component :is="s.url ? 'a' : 'div'" class="row" v-bind="link(s.url)">
                  <span class="rank-n">{{ i + 11 }}</span>
                  <span class="cover">
                    <img v-if="s.cover" :src="s.cover" alt="" loading="lazy" />
                    <MusicalNoteIcon v-else aria-hidden="true" />
                  </span>
                  <span class="meta">
                    <strong>{{ s.name }}</strong>
                    <span>{{ s.artists }}</span>
                  </span>
                </component>
              </li>
            </ol>
          </Fold>
        </div>
      </section>

      <!-- Lately vs the past year -->
      <section v-if="moves" v-reveal class="card">
        <h2 class="card-title">{{ $t('stats.moves') }}</h2>
        <div class="moves">
          <div v-if="moves.rising.length" class="move">
            <h3 class="move-head"><span class="move-ic up"><ArrowTrendingUpIcon aria-hidden="true" /></span>{{ $t('stats.rising') }}</h3>
            <ul class="pills">
              <li v-for="a in moves.rising" :key="a.id" class="pill up">{{ a.name }}</li>
            </ul>
          </div>
          <div v-if="moves.fading.length" class="move">
            <h3 class="move-head"><span class="move-ic down"><ArrowTrendingDownIcon aria-hidden="true" /></span>{{ $t('stats.fading') }}</h3>
            <ul class="pills">
              <li v-for="a in moves.fading" :key="a.id" class="pill down">{{ a.name }}</li>
            </ul>
          </div>
        </div>
        <p v-if="moves.newSongs" class="lead">{{ $t('stats.newSongs', { n: moves.newSongs, of: moves.of }) }}</p>
      </section>

      <!-- Recently played -->
      <section v-reveal class="card">
        <div class="card-head">
          <h2 class="card-title">{{ $t('stats.recent') }}</h2>
          <span v-if="recent?.length" class="chip quiet">{{ $t('stats.lastN', { n: recent.length }) }}</span>
        </div>
        <p v-if="!recent" class="quiet">{{ $t('spotify.loading') }}</p>
        <p v-else-if="!recent.length" class="empty-state">{{ $t('stats.noRecent') }}</p>
        <template v-else>
          <div class="tiles">
            <div class="tile sky">
              <CountUp class="tile-num" :value="recentStats.minutes" />
              <span class="tile-label">{{ $t('stats.minutes') }}</span>
            </div>
            <div class="tile">
              <CountUp class="tile-num" :value="recentStats.artists" />
              <span class="tile-label">{{ $t('stats.artists') }}</span>
            </div>
            <div class="tile wide">
              <strong class="tile-text">{{ recentStats.top.name }}</strong>
              <span class="tile-label">{{ $t('stats.mostPlayedLately', { n: recentStats.top.n }) }}</span>
            </div>
          </div>
          <h3 class="sub">{{ $t('stats.byHour') }} <span>{{ $t('stats.since', { when: ago(recentStats.since) }) }}</span></h3>
          <StatColumns :items="recentStats.hours" :highlight="nowHour" tint="sky" :height="96" />
          <ul class="rows">
            <li v-for="s in recent.slice(0, 8)" :key="s.playedAt">
              <component :is="s.url ? 'a' : 'div'" class="row" v-bind="link(s.url)">
                <span class="cover">
                  <img v-if="s.cover" :src="s.cover" alt="" loading="lazy" />
                  <MusicalNoteIcon v-else aria-hidden="true" />
                </span>
                <span class="meta">
                  <strong>{{ s.name }}</strong>
                  <span>{{ s.artists }}</span>
                </span>
                <span class="when">{{ ago(s.playedAt) }}</span>
              </component>
            </li>
          </ul>
          <Fold v-if="recent.length > 8">
            <template #summary>{{ $t('stats.allN', { n: recent.length }) }}</template>
            <ul class="rows">
              <li v-for="s in recent.slice(8)" :key="s.playedAt">
                <component :is="s.url ? 'a' : 'div'" class="row" v-bind="link(s.url)">
                  <span class="cover">
                    <img v-if="s.cover" :src="s.cover" alt="" loading="lazy" />
                    <MusicalNoteIcon v-else aria-hidden="true" />
                  </span>
                  <span class="meta">
                    <strong>{{ s.name }}</strong>
                    <span>{{ s.artists }}</span>
                  </span>
                  <span class="when">{{ ago(s.playedAt) }}</span>
                </component>
              </li>
            </ul>
          </Fold>
        </template>
      </section>
    </template>

    <!-- Your library -->
    <section v-reveal class="card">
      <div class="card-head">
        <h2 class="card-title">{{ $t('stats.library') }}</h2>
        <span v-if="lib?.n" class="chip quiet">{{ $t('stats.librarySub', { n: lib.playlists }) }}</span>
      </div>
      <p v-if="libLoading" class="quiet">{{ libStep ? $t('stats.reading', { name: libStep }) : $t('spotify.loading') }}</p>
      <p v-else-if="lib && !lib.n" class="empty-state">{{ $t('spotify.empty') }}</p>
      <template v-else-if="lib">
        <div class="tiles four">
          <div class="tile butter">
            <CountUp class="tile-num" :value="lib.n" />
            <span class="tile-label">{{ $t('stats.songs') }}</span>
          </div>
          <div class="tile">
            <CountUp class="tile-num" :value="hours(lib.ms)" />
            <span class="tile-label">{{ $t('stats.hours') }}</span>
          </div>
          <div class="tile">
            <CountUp class="tile-num" :value="lib.artists" />
            <span class="tile-label">{{ $t('stats.artists') }}</span>
          </div>
          <div class="tile">
            <CountUp class="tile-num" :value="lib.albums" />
            <span class="tile-label">{{ $t('stats.albums') }}</span>
          </div>
        </div>

        <h3 class="sub">{{ $t('stats.mostSaved') }}</h3>
        <ol class="hbars">
          <li v-for="(a, i) in lib.topArtists" :key="a.name" :style="{ '--i': i }">
            <span class="hb-name">{{ a.name }}</span>
            <span class="hb-value">{{ fmt(a.count) }}</span>
            <span class="hb-track"><span class="hb-bar" :style="{ width: `${(a.count / lib.topArtists[0].count) * 100}%` }" /></span>
          </li>
        </ol>

        <template v-if="lib.decadeItems.length > 1">
          <h3 class="sub">{{ $t('stats.decades') }}</h3>
          <StatColumns :items="lib.decadeItems" :highlight="lib.thisDecade" tint="butter" :height="96" />
        </template>

        <template v-if="lib.likedYear">
          <h3 class="sub">{{ $t('stats.likedPerMonth') }} <span>{{ $t('stats.likedYear', { n: fmt(lib.likedYear) }) }}</span></h3>
          <StatColumns :items="lib.likedMonths" :highlight="lib.thisMonth" tint="rose" :height="96" />
        </template>

        <dl class="facts">
          <div v-if="lib.firstLiked">
            <dt>{{ $t('stats.firstLiked') }}</dt>
            <dd><strong>{{ lib.firstLiked.name }}</strong><span>{{ mainArtist(lib.firstLiked) }} · {{ date(lib.firstLiked.addedAt) }}</span></dd>
          </div>
          <div>
            <dt>{{ $t('stats.average') }}</dt>
            <dd><strong>{{ clock(lib.average) }}</strong></dd>
          </div>
          <div v-if="lib.longest">
            <dt>{{ $t('stats.longest') }}</dt>
            <dd><strong>{{ lib.longest.name }}</strong><span>{{ mainArtist(lib.longest) }} · {{ clock(lib.longest.ms) }}</span></dd>
          </div>
          <div v-if="lib.shortest">
            <dt>{{ $t('stats.shortest') }}</dt>
            <dd><strong>{{ lib.shortest.name }}</strong><span>{{ mainArtist(lib.shortest) }} · {{ clock(lib.shortest.ms) }}</span></dd>
          </div>
          <div v-if="lib.oldest">
            <dt>{{ $t('stats.oldest') }}</dt>
            <dd><strong>{{ lib.oldest.name }}</strong><span>{{ mainArtist(lib.oldest) }} · {{ lib.oldest.year }}</span></dd>
          </div>
          <div v-if="lib.newest">
            <dt>{{ $t('stats.newest') }}</dt>
            <dd><strong>{{ lib.newest.name }}</strong><span>{{ mainArtist(lib.newest) }} · {{ lib.newest.year }}</span></dd>
          </div>
          <div>
            <dt>{{ $t('stats.explicit') }}</dt>
            <dd><strong>{{ pct(lib.explicit) }}</strong></dd>
          </div>
          <div>
            <dt>{{ $t('stats.singles') }}</dt>
            <dd><strong>{{ pct(lib.singles) }}</strong></dd>
          </div>
          <div v-if="lib.playlists > 1">
            <dt>{{ $t('stats.inSeveral') }}</dt>
            <dd><strong>{{ fmt(lib.inSeveral) }}</strong></dd>
          </div>
          <div>
            <dt>{{ $t('stats.doubles') }}</dt>
            <dd><strong>{{ fmt(lib.doubles) }}</strong></dd>
          </div>
        </dl>
      </template>
    </section>

    <!-- Full listening history (Spotify's data download) -->
    <section v-reveal class="card">
      <div class="card-head">
        <h2 class="card-title">{{ $t('stats.history') }}</h2>
        <span v-if="hist" class="chip quiet">{{ date(hist.from) }} – {{ date(hist.to) }}</span>
      </div>

      <template v-if="!hist">
        <p class="how">{{ $t('stats.historyHow') }}</p>
        <div class="actions">
          <label class="btn btn-primary file" :class="{ busy: reading }">
            <input type="file" class="visually-hidden" accept=".zip,.json,application/zip,application/json" multiple :disabled="reading" @change="onFiles" />
            {{ reading ? $t('stats.historyReading') : $t('stats.historyChoose') }}
          </label>
          <a class="btn btn-ghost" href="https://www.spotify.com/account/privacy/" target="_blank" rel="noopener">{{ $t('stats.historyOpen') }}</a>
        </div>
        <p class="quiet small">{{ $t('stats.historyLocal') }}</p>
      </template>

      <template v-else>
        <p v-if="hist.kind === 'account'" class="lead">{{ $t('stats.lastYearOnly') }}</p>
        <div class="tiles four">
          <div class="tile mint">
            <CountUp class="tile-num" :value="hist.hoursTotal" />
            <span class="tile-label">{{ $t('stats.listened') }}</span>
          </div>
          <div class="tile">
            <CountUp class="tile-num" :value="hist.plays" />
            <span class="tile-label">{{ $t('stats.playsLabel') }}</span>
          </div>
          <div class="tile">
            <CountUp class="tile-num" :value="hist.artistCount" />
            <span class="tile-label">{{ $t('stats.artists') }}</span>
          </div>
          <div class="tile">
            <CountUp class="tile-num" :value="hist.days" />
            <span class="tile-label">{{ $t('stats.daysListened') }}</span>
          </div>
        </div>

        <h3 class="sub">{{ $t('stats.topByHours') }}</h3>
        <ol class="hbars mint">
          <li v-for="(a, i) in hist.topArtists" :key="a.name" :style="{ '--i': i }">
            <span class="hb-name">{{ a.name }}</span>
            <span class="hb-value">{{ $t('stats.hoursN', { n: fmt(hours(a.ms)) }) }}</span>
            <span class="hb-track"><span class="hb-bar" :style="{ width: `${(a.ms / hist.maxArtistMs) * 100}%` }" /></span>
          </li>
        </ol>
        <Fold v-if="hist.restArtists.length">
          <template #summary>{{ $t('stats.allN', { n: hist.artists.length }) }}</template>
          <ol class="plain" start="11">
            <li v-for="a in hist.restArtists" :key="a.name">
              <span>{{ a.name }}</span><span class="when">{{ $t('stats.hoursN', { n: fmt(hours(a.ms)) }) }}</span>
            </li>
          </ol>
        </Fold>

        <h3 class="sub">{{ $t('stats.topByPlays') }}</h3>
        <ol class="rows">
          <li v-for="(s, i) in hist.topTracks" :key="s.name + s.artist">
            <div class="row">
              <span class="rank-n" :class="{ first: i === 0 }">{{ i + 1 }}</span>
              <span class="meta">
                <strong>{{ s.name }}</strong>
                <span>{{ s.artist }}</span>
              </span>
              <span class="when">{{ $t('stats.plays', { n: fmt(s.plays) }) }}</span>
            </div>
          </li>
        </ol>
        <Fold v-if="hist.restTracks.length">
          <template #summary>{{ $t('stats.allN', { n: hist.tracks.length }) }}</template>
          <ol class="plain" start="11">
            <li v-for="s in hist.restTracks" :key="s.name + s.artist">
              <span>{{ s.name }} · {{ s.artist }}</span><span class="when">{{ $t('stats.plays', { n: fmt(s.plays) }) }}</span>
            </li>
          </ol>
        </Fold>

        <template v-if="hist.yearItems.length > 1">
          <h3 class="sub">{{ $t('stats.perYear') }}</h3>
          <StatColumns :items="hist.yearItems" :highlight="hist.thisYear" tint="mint" :height="96" />
        </template>
        <h3 class="sub">{{ $t('stats.byHour') }}</h3>
        <StatColumns :items="hist.hourItems" :highlight="nowHour" tint="mint" :height="96" />
        <h3 class="sub">{{ $t('stats.byWeekday') }}</h3>
        <StatColumns :items="hist.weekdayItems" :highlight="hist.today" tint="mint" :height="96" />

        <dl class="facts">
          <div v-if="hist.busiest">
            <dt>{{ $t('stats.busiest') }}</dt>
            <dd><strong>{{ date(hist.busiest.day) }}</strong><span>{{ $t('stats.hoursN', { n: fmt(Math.round(hist.busiest.ms / 360000) / 10) }) }}</span></dd>
          </div>
          <div v-if="hist.streak?.days > 1">
            <dt>{{ $t('stats.streak') }}</dt>
            <dd><strong>{{ $t('stats.streakDays', { n: fmt(hist.streak.days) }) }}</strong><span>{{ date(hist.streak.from) }} – {{ date(hist.streak.to) }}</span></dd>
          </div>
          <div v-if="hist.skipRate !== null">
            <dt>{{ $t('stats.skipped') }}</dt>
            <dd><strong>{{ pct(hist.skipRate) }}</strong></dd>
          </div>
          <div>
            <dt>{{ $t('stats.songs') }}</dt>
            <dd><strong>{{ fmt(hist.trackCount) }}</strong></dd>
          </div>
        </dl>

        <p class="foot">
          <label class="link file">
            <input type="file" class="visually-hidden" accept=".zip,.json,application/zip,application/json" multiple :disabled="reading" @change="onFiles" />
            {{ reading ? $t('stats.historyReading') : $t('stats.historyReplace') }}
          </label>
          ·
          <button type="button" class="link" @click="forget">{{ $t('stats.forget') }}</button>
        </p>
      </template>

      <Expand>
        <p v-if="historyError" class="note bad" role="status">{{ historyError }}</p>
      </Expand>
    </section>
  </div>
</template>

<style scoped>
.stats {
  display: grid;
  gap: 16px;
}

.card {
  display: grid;
  gap: 14px;
  min-width: 0;
}

.card-head {
  flex-wrap: wrap;
  gap: 8px 12px;
  margin: 0;
}

.card-head .card-title {
  white-space: nowrap;
}

.quiet {
  margin: 0;
  color: var(--muted);
  font-size: 0.92rem;
  font-weight: 500;
}

.quiet.small {
  font-size: 0.82rem;
}

.lead {
  margin: 0;
  color: var(--muted);
  font-size: 0.9rem;
  font-weight: 600;
}

.segmented {
  width: 100%;
}

/* ---------- Asking for the Stats permissions ---------- */
.ask {
  justify-items: center;
  padding: 28px 22px;
  text-align: center;
}

.ask-icon {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  border-radius: var(--r-ctl);
  background: var(--gloss), var(--lav);
  color: var(--ink);
  transform: rotate(-6deg);
}

.ask-icon svg {
  width: 28px;
  height: 28px;
}

/* ---------- Pictures ---------- */
.pic,
.cover {
  position: relative;
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: var(--surface-2);
  color: var(--fg);
}

.pic img,
.cover img {
  width: 100%;
  height: 100%;
  border-radius: inherit;
  object-fit: cover;
}

.pic svg,
.cover svg {
  width: 40%;
  height: 40%;
}

.pic.big {
  width: 104px;
  height: 104px;
  box-shadow: 0 0 0 3px var(--line);
}

.pic.small {
  width: 40px;
  height: 40px;
}

.cover {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: var(--gloss), var(--mint);
}

/* ---------- Top artists ---------- */
.top-block {
  display: grid;
  gap: 16px;
  min-width: 0;
}

.hero {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 16px;
  border-radius: var(--r-card);
  background: var(--sheen), color-mix(in srgb, var(--lav) 26%, transparent);
  box-shadow: var(--rim), inset 0 0 0 1px var(--card-edge);
  color: var(--fg);
  text-decoration: none;
  animation: rise 0.5s var(--spring) backwards;
}

.hero-text {
  display: grid;
  justify-items: start;
  gap: 8px;
  min-width: 0;
}

.hero-text .chip {
  background: var(--accent);
  color: var(--ink);
}

.hero-text strong {
  max-width: 100%;
  font-family: var(--font-display);
  font-size: clamp(1.6rem, 7vw, 2.3rem);
  font-weight: 800;
  line-height: 1.02;
  letter-spacing: -0.04em;
  overflow-wrap: anywhere;
}

.artist-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

@media (min-width: 640px) {
  .artist-grid {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }
}

.artist {
  display: grid;
  justify-items: center;
  gap: 8px;
  min-width: 0;
  color: var(--fg);
  text-decoration: none;
}

.badge {
  position: absolute;
  right: -2px;
  bottom: -2px;
  display: grid;
  place-items: center;
  min-width: 26px;
  height: 26px;
  padding: 0 6px;
  border-radius: var(--r-ctl);
  background: var(--accent);
  color: var(--on-accent);
  box-shadow: var(--gloss-rim);
  font-size: 0.76rem;
  font-weight: 800;
}

.artist-name {
  max-width: 100%;
  overflow: hidden;
  font-size: 0.88rem;
  font-weight: 700;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ---------- Song rows ---------- */
.rows {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 8px;
  border-radius: var(--r-ctl);
  color: var(--fg);
  text-decoration: none;
  transition: background-color 0.2s;
}

.row .meta {
  flex: 1;
}

@media (hover: hover) {
  a.row:hover,
  a.artist:hover .artist-name {
    background: var(--surface-2);
  }

  a.artist:hover .artist-name {
    background: none;
    color: var(--link);
  }
}

.rank-n {
  min-width: 26px;
  color: var(--muted);
  font-family: var(--font-display);
  font-size: 1.05rem;
  font-weight: 800;
  text-align: center;
  letter-spacing: -0.03em;
}

.rank-n.first {
  color: var(--fg);
  font-size: 1.35rem;
}

.meta {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.meta strong,
.meta span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.meta strong {
  font-family: var(--font-display);
  font-size: 1rem;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.meta span {
  color: var(--muted);
  font-size: 0.84rem;
  font-weight: 500;
}

.when {
  color: var(--muted);
  font-size: 0.8rem;
  font-weight: 600;
  white-space: nowrap;
}

/* ---------- Rising / fading ---------- */
.moves {
  display: grid;
  gap: 14px;
}

@media (min-width: 640px) {
  .moves {
    grid-template-columns: 1fr 1fr;
  }
}

.move {
  display: grid;
  gap: 10px;
  align-content: start;
}

.move-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 0.92rem;
  font-weight: 700;
}

.move-ic {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  color: var(--ink);
}

.move-ic svg {
  width: 17px;
  height: 17px;
  stroke-width: 2.2;
}

.move-ic.up,
.pill.up {
  background: var(--gloss), var(--mint);
}

.move-ic.down,
.pill.down {
  background: var(--gloss), var(--peach);
}

.pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.pill {
  padding: 6px 12px;
  border-radius: var(--r-ctl);
  color: var(--ink);
  font-size: 0.86rem;
  font-weight: 700;
}

/* ---------- Number tiles ---------- */
.tiles {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

@media (min-width: 640px) {
  .tiles {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  .tiles .tile.wide {
    grid-column: span 2;
  }
}

.tile.wide {
  grid-column: 1 / -1;
}

.tile {
  display: grid;
  align-content: end;
  gap: 4px;
  min-width: 0;
  min-height: 92px;
  padding: 14px 16px;
  border-radius: var(--r-ctl);
  background: var(--surface-2);
  color: var(--fg);
}

.tile.sky,
.tile.butter,
.tile.mint {
  box-shadow: var(--rim);
}

.tile.sky {
  background: var(--sheen), color-mix(in srgb, var(--sky) 26%, transparent);
}

.tile.butter {
  background: var(--sheen), color-mix(in srgb, var(--butter) 26%, transparent);
}

.tile.mint {
  background: var(--sheen), color-mix(in srgb, var(--mint) 26%, transparent);
}

.tile-num,
.tile-text {
  font-family: var(--font-display);
  font-size: 2rem;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.035em;
}

.tile-text {
  overflow: hidden;
  font-size: 1.4rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tile-label {
  font-size: 0.8rem;
  font-weight: 700;
  opacity: 0.75;
}

/* ---------- Sub-headings inside a card ---------- */
.sub {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 12px;
  margin: 6px 0 0;
  font-size: 0.95rem;
  font-weight: 800;
}

.sub span {
  color: var(--muted);
  font-size: 0.8rem;
  font-weight: 600;
}

/* ---------- Horizontal bars (one series, values written out) ---------- */
.hbars {
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.hbars li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 5px 12px;
}

.hb-name {
  overflow: hidden;
  font-size: 0.9rem;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hb-value {
  color: var(--muted);
  font-size: 0.82rem;
  font-weight: 700;
}

.hb-track {
  grid-column: 1 / -1;
  height: 10px;
  overflow: hidden;
  border-radius: var(--r-ctl);
  background: var(--surface-2);
}

.hb-bar {
  display: block;
  height: 100%;
  min-width: 10px;
  border-radius: var(--r-ctl);
  background: var(--butter);
  transform-origin: left;
  animation: grow-x 0.7s var(--spring) backwards;
  animation-delay: calc(0.1s + var(--i) * 0.04s);
}

.hbars li:first-child .hb-bar {
  background: var(--accent);
}

.hbars.mint .hb-bar {
  background: var(--gloss), var(--mint);
}

.hbars.mint li:first-child .hb-bar {
  background: var(--accent);
}

@keyframes grow-x {
  from {
    transform: scaleX(0);
  }
}

/* ---------- Facts ---------- */
.facts {
  display: grid;
  gap: 0;
  margin: 4px 0 0;
}

.facts > div {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: baseline;
  gap: 12px;
  padding: 11px 0;
  border-top: 1px solid var(--line);
}

.facts dt {
  color: var(--muted);
  font-size: 0.86rem;
  font-weight: 600;
}

.facts dd {
  display: grid;
  gap: 2px;
  min-width: 0;
  margin: 0;
  text-align: right;
}

.facts dd strong,
.facts dd span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.facts dd strong {
  font-size: 0.95rem;
  font-weight: 800;
}

.facts dd span {
  color: var(--muted);
  font-size: 0.8rem;
  font-weight: 600;
}

/* ---------- History ---------- */
.how {
  margin: 0;
  font-size: 0.95rem;
  line-height: 1.5;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.file {
  position: relative;
  cursor: pointer;
}

.file.busy {
  opacity: 0.7;
}

.file:focus-within {
  outline: 2px solid var(--link);
  outline-offset: 2px;
}

.plain {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 4px 0 0 28px;
  font-size: 0.88rem;
  font-weight: 600;
}

.plain li span:first-child {
  margin-right: 8px;
}

.foot {
  margin: 0;
  color: var(--muted);
  font-size: 0.86rem;
  text-align: center;
}

.link {
  padding: 0;
  border: 0;
  background: none;
  color: var(--link);
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.note {
  margin: 0;
  padding: 12px 16px;
  border-radius: var(--r-ctl);
  font-size: 0.92rem;
  font-weight: 600;
}

.note.bad {
  background-color: color-mix(in srgb, var(--peach) var(--wash-strong), var(--surface));
}
</style>
