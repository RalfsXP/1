<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import {
  ArrowLeftIcon,
  ArrowTopRightOnSquareIcon,
  HeartIcon,
  MagnifyingGlassIcon,
  MusicalNoteIcon,
  PlusIcon,
  QueueListIcon,
  TrashIcon,
  XMarkIcon,
} from '@heroicons/vue/24/outline'
import AppLogo from '@/components/AppLogo.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import Expand from '@/components/Expand.vue'
import PhoneMenu from '@/components/PhoneMenu.vue'
import MusicIntro from '@/components/MusicIntro.vue'
import SpotifyStats from '@/components/SpotifyStats.vue'
import ThemeToggle from '@/components/ThemeToggle.vue'
import { user } from '@/lib/auth'
import { vSlidePill } from '@/lib/directives'
import { t } from '@/lib/i18n'
import { usePhoneMenu } from '@/lib/nav'
import * as spotify from '@/lib/spotify'

/*
 * /spotify (public): two tabs.
 *  - Playlists (v2.0): bulk playlist editing. Liked Songs is listed first, like a playlist (v2.1). Pick songs from
 *    one or several playlists — the selection survives switching — then add them all to a new or existing playlist
 *    (songs already in it are skipped) or to Liked Songs, or remove them from the playlist you are looking at.
 *  - Stats (v2.1): components/SpotifyStats.vue.
 * Everything runs in the browser (lib/spotify.js). Search was removed in v2.1.
 */
const showMenu = usePhoneMenu()
const intro = ref(true) // the vinyl intro, every visit (the page loads underneath meanwhile)
const configured = Boolean(spotify.CLIENT_ID) || spotify.DEMO
const connected = spotify.connected
const account = ref(null) // { id, display_name }
const note = ref('') // last result ("Added 12 songs to …") or an error
const noteError = ref(false)

function say(text, isError = false) {
  note.value = text
  noteError.value = isError
}

function fail(e) {
  if (e?.status === 403) say(t('spotify.forbidden'), true)
  else if (e?.status === 401) say(t('spotify.expired'), true)
  else say(t('spotify.error'), true)
}

/* ---------- Tabs: Playlists | Stats ---------- */
const TAB_KEY = 'merkis-spotify-source' // v2.0 stored lists | liked | search here; anything but 'stats' = Playlists
const tab = ref(localStorage.getItem(TAB_KEY) === 'stats' ? 'stats' : 'lists')
watch(tab, (v) => localStorage.setItem(TAB_KEY, v))

/* Liked Songs sits at the top of the playlists, as one more playlist (id 'liked'). */
const LIKED = 'liked'
const likedTotal = ref(null)
const playlists = ref(null) // your own playlists (not Liked Songs)
const openList = ref(null) // the playlist being looked at (Liked Songs included)
const listTracks = ref({}) // playlist id → tracks (cache for this visit)
const listLoading = ref(false)

const likedEntry = computed(() => ({
  id: LIKED,
  liked: true,
  name: t('spotify.liked'),
  count: listTracks.value[LIKED]?.length ?? likedTotal.value,
  url: 'https://open.spotify.com/collection/tracks',
}))
const allLists = computed(() => (playlists.value ? [likedEntry.value, ...playlists.value] : null))

async function loadPlaylists(force = false) {
  if (playlists.value && !force) return
  try {
    const [lists, total] = await Promise.all([spotify.myPlaylists(account.value.id), spotify.likedCount()])
    likedTotal.value = total
    playlists.value = lists
  } catch (e) {
    fail(e)
  }
}

const inFlight = {}
const loaded = new Set() // lists whose every song is in listTracks (a list still loading shows its first pages)
async function tracksOf(id, onPage) {
  if (loaded.has(id)) return listTracks.value[id]
  // One request chain per list, even when Stats and the list on screen ask at once.
  inFlight[id] ??= (id === LIKED ? spotify.likedTracks(onPage) : spotify.playlistTracks(id, onPage)).finally(() => delete inFlight[id])
  const tracks = await inFlight[id]
  listTracks.value = { ...listTracks.value, [id]: tracks }
  loaded.add(id)
  return tracks
}

/** Stats → Your library: Liked Songs + every playlist of yours (cached, so opening them later is instant). */
async function loadLibrary(onStep) {
  await loadPlaylists()
  if (!playlists.value) throw new Error('playlists')
  onStep(t('spotify.liked'))
  const liked = await tracksOf(LIKED)
  const lists = []
  for (const p of playlists.value) {
    onStep(p.name)
    lists.push({ id: p.id, name: p.name, tracks: await tracksOf(p.id) })
  }
  return { liked, lists }
}

async function openPlaylist(p) {
  openList.value = p
  filter.value = ''
  if (loaded.has(p.id)) return
  listLoading.value = true
  try {
    await tracksOf(p.id, (part) => openList.value?.id === p.id && (listTracks.value = { ...listTracks.value, [p.id]: part }))
  } catch (e) {
    fail(e)
  } finally {
    listLoading.value = false
  }
}

function setTab(v) {
  if (tab.value !== v) say('')
  tab.value = v
  filter.value = ''
  limit.value = PAGE
  if (v === 'lists') loadPlaylists()
}

/* ---------- The list on screen ---------- */
const filter = ref('')
const PAGE = 100 // rows rendered at a time (Liked Songs can run into thousands)
const limit = ref(PAGE)
watch(filter, () => (limit.value = PAGE))

const baseTracks = computed(() => (openList.value ? listTracks.value[openList.value.id] || [] : []))

const shown = computed(() => {
  const words = filter.value.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return baseTracks.value
  return baseTracks.value.filter((s) => {
    const text = `${s.name} ${s.artists} ${s.album}`.toLowerCase()
    return words.every((w) => text.includes(w))
  })
})
const visible = computed(() => shown.value.slice(0, limit.value))
const showTracks = computed(() => tab.value === 'lists' && openList.value)
const loadingList = computed(() => listLoading.value)

/* ---------- Selection (by URI, kept across sources) ---------- */
const selected = ref(new Map()) // uri → track
const count = computed(() => selected.value.size)
let anchor = null // index in `shown` of the last tap, for Shift+click ranges

function toggle(track, index, e) {
  const next = new Map(selected.value)
  if (e?.shiftKey && anchor !== null && anchor < shown.value.length) {
    const [from, to] = anchor < index ? [anchor, index] : [index, anchor]
    const on = !next.has(track.uri)
    for (const s of shown.value.slice(from, to + 1)) on ? next.set(s.uri, s) : next.delete(s.uri)
  } else if (next.has(track.uri)) next.delete(track.uri)
  else next.set(track.uri, track)
  anchor = index
  selected.value = next
}

const allShownSelected = computed(() => shown.value.length > 0 && shown.value.every((s) => selected.value.has(s.uri)))

function selectShown() {
  const next = new Map(selected.value)
  if (allShownSelected.value) shown.value.forEach((s) => next.delete(s.uri))
  else shown.value.forEach((s) => next.set(s.uri, s))
  selected.value = next
}

function clearSelection() {
  selected.value = new Map()
  anchor = null
  removing.value = false
  selOpen.value = false
}

/* ---------- The selection bubble (bottom left, like the menu button on the right) ----------
   Shows only how many songs are picked; every extra song moves it on to the next pastel. Tapping it stacks the
   options above it, each in its own bubble. */
const PASTELS = ['lav', 'mint', 'peach', 'butter', 'sky', 'rose']
const bubbleTint = computed(() => `var(--${PASTELS[(Math.max(count.value, 1) - 1) % PASTELS.length]})`)
const selOpen = ref(false)
watch(count, (n) => {
  if (!n) selOpen.value = false
  removing.value = false
})
const onSelKey = (e) => e.key === 'Escape' && (selOpen.value = false)
watch(selOpen, (o) => {
  if (!o) removing.value = false
  o ? addEventListener('keydown', onSelKey) : removeEventListener('keydown', onSelKey)
})
onBeforeUnmount(() => removeEventListener('keydown', onSelKey))

/* ---------- Add to… / Remove ---------- */
const picking = ref(false) // false | 'add' (existing playlist) | 'new'
const newName = ref('')
const busy = ref(false)

function openPicker(mode) {
  selOpen.value = false
  picking.value = mode
  if (mode === 'add') loadPlaylists()
}

async function addTo(target) {
  if (busy.value) return
  busy.value = true
  try {
    const uris = [...selected.value.keys()]
    const have = new Set((await tracksOf(target.id)).map((s) => s.uri))
    const fresh = uris.filter((u) => !have.has(u))
    await spotify.addToPlaylist(target.id, fresh)
    // Keep the cached copy current, so a second "Add to" (or opening it) sees the new songs.
    listTracks.value = { ...listTracks.value, [target.id]: [...listTracks.value[target.id], ...fresh.map((u) => selected.value.get(u))] }
    target.count = (target.count ?? 0) + fresh.length
    say(
      !fresh.length
        ? t('spotify.alreadyAll', { n: uris.length, name: target.name })
        : fresh.length === uris.length
          ? t('spotify.added', { n: fresh.length, name: target.name })
          : t('spotify.addedSome', { n: fresh.length, name: target.name, skipped: uris.length - fresh.length }),
    )
    picking.value = false
    clearSelection()
  } catch (e) {
    picking.value = false
    fail(e)
  } finally {
    busy.value = false
  }
}

async function addToLiked() {
  if (busy.value) return
  selOpen.value = false
  busy.value = true
  try {
    // Which are saved already: from the loaded list, else ask Spotify (it would just re-save them otherwise).
    const have = new Set((await tracksOf(LIKED)).map((s) => s.uri))
    const fresh = [...selected.value.keys()].filter((u) => !have.has(u))
    await spotify.saveToLiked(fresh)
    // Newest first, like Spotify shows them.
    const now = new Date().toISOString()
    listTracks.value = { ...listTracks.value, [LIKED]: [...fresh.map((u) => ({ ...selected.value.get(u), addedAt: now })), ...listTracks.value[LIKED]] }
    const skipped = selected.value.size - fresh.length
    say(
      !fresh.length
        ? t('spotify.alreadyAll', { n: skipped, name: t('spotify.liked') })
        : skipped
          ? t('spotify.likedSome', { n: fresh.length, skipped })
          : t('spotify.likedAll', { n: fresh.length }),
    )
    picking.value = false
    clearSelection()
  } catch (e) {
    picking.value = false
    fail(e)
  } finally {
    busy.value = false
  }
}

async function createAndAdd() {
  const name = newName.value.trim()
  if (!name || busy.value) return
  busy.value = true
  let made
  try {
    made = await spotify.createPlaylist(name)
    listTracks.value = { ...listTracks.value, [made.id]: [] }
    loaded.add(made.id)
    playlists.value = [made, ...(playlists.value || [])]
    newName.value = ''
  } catch (e) {
    picking.value = false
    fail(e)
  } finally {
    busy.value = false
  }
  if (made) await addTo(made)
}

// Liked Songs has its own option ("Add to Liked Songs"), so the picker lists only real playlists.
const pickable = computed(() => (playlists.value || []).filter((p) => p.id !== openList.value?.id))

// Remove = only from the playlist on screen (Liked Songs too), only its selected songs. Two taps, like deleting a whiteboard.
const inOpenList = computed(() => {
  if (!openList.value) return []
  const here = new Set((listTracks.value[openList.value.id] || []).map((s) => s.uri))
  return [...selected.value.keys()].filter((u) => here.has(u))
})
const removing = ref(false)

async function remove() {
  if (!removing.value) {
    removing.value = true
    return
  }
  const list = openList.value
  const uris = inOpenList.value
  busy.value = true
  try {
    if (list.liked) await spotify.removeFromLiked(uris)
    else await spotify.removeFromPlaylist(list.id, uris)
    const gone = new Set(uris)
    listTracks.value = { ...listTracks.value, [list.id]: listTracks.value[list.id].filter((s) => !gone.has(s.uri)) }
    if (!list.liked) list.count = Math.max(0, (list.count ?? uris.length) - uris.length)
    say(t('spotify.removed', { n: uris.length, name: list.name }))
    clearSelection()
  } catch (e) {
    fail(e)
  } finally {
    busy.value = false
    removing.value = false
  }
}

/* ---------- Connect ---------- */
const connecting = ref(false)

async function start() {
  connecting.value = true
  try {
    await spotify.connect()
    if (spotify.DEMO) await loadAccount() // no trip to Spotify and back
  } catch {
    connecting.value = false
    say(t('spotify.error'), true)
  }
  if (spotify.DEMO) connecting.value = false
}

async function loadAccount() {
  try {
    account.value = await spotify.me()
    setTab(tab.value)
  } catch (e) {
    fail(e)
  }
}

function disconnect() {
  spotify.disconnect()
  account.value = null
  playlists.value = openList.value = likedTotal.value = null
  listTracks.value = {}
  loaded.clear()
  clearSelection()
  say('')
}

onMounted(async () => {
  if (!configured) return
  const back = await spotify.finishConnect()
  if (back === 'denied') say(t('spotify.denied'), true)
  if (back === 'failed') say(t('spotify.failed'), true)
  if (connected.value) await loadAccount()
})

const plural = (n) => t(n === 1 ? 'spotify.song' : 'spotify.songs', { n })
</script>

<template>
  <div class="spotify" :class="{ 'has-bar': count && tab === 'lists', 'with-menu': showMenu }">
    <header class="top">
      <h1 class="brand">
        <RouterLink :to="user ? '/home' : '/'" class="home"><AppLogo word="playlists" /></RouterLink>
      </h1>
      <ThemeToggle class="toggle" />
    </header>

    <main class="page narrow">
      <Expand>
        <p v-if="note" class="note" :class="{ bad: noteError }" role="status">{{ note }}</p>
      </Expand>

      <section v-if="!configured" class="card intro rise">
        <span class="intro-icon"><QueueListIcon aria-hidden="true" /></span>
        <p class="page-sub">{{ $t('spotify.notSetUp') }}</p>
      </section>

      <section v-else-if="!connected" class="card intro rise">
        <span class="intro-icon"><QueueListIcon aria-hidden="true" /></span>
        <p class="page-sub">{{ $t('spotify.sub') }}</p>
        <button type="button" class="btn btn-primary btn-lg" :disabled="connecting" @click="start">
          {{ connecting ? $t('spotify.connecting') : $t('spotify.connect') }}
        </button>
      </section>

      <template v-else>
        <div v-slide-pill class="segmented raised rise" role="group" :aria-label="$t('spotify.sections')">
          <button type="button" :aria-pressed="tab === 'lists'" @click="setTab('lists')">{{ $t('spotify.playlists') }}</button>
          <button type="button" :aria-pressed="tab === 'stats'" @click="setTab('stats')">{{ $t('stats.tab') }}</button>
        </div>

        <!-- Stats waits for the account (playlists are filtered by owner id). -->
        <template v-if="tab === 'stats'">
          <SpotifyStats v-if="account" :load-library="loadLibrary" @error="fail" />
          <p v-else class="empty-state">{{ $t('spotify.loading') }}</p>
        </template>

        <!-- Playlists (Liked Songs first): pick one first -->
        <template v-if="tab === 'lists' && !openList">
          <p v-if="!allLists" class="empty-state">{{ $t('spotify.loading') }}</p>
          <ul v-else class="list stagger">
            <li v-for="p in allLists" :key="p.id">
              <button type="button" class="row list-row" @click="openPlaylist(p)">
                <span class="cover" :class="{ liked: p.liked }">
                  <img v-if="p.cover" :src="p.cover" alt="" loading="lazy" />
                  <HeartIcon v-else-if="p.liked" aria-hidden="true" />
                  <QueueListIcon v-else aria-hidden="true" />
                </span>
                <span class="meta">
                  <strong>{{ p.name }}</strong>
                  <span v-if="p.count !== null">{{ plural(p.count) }}</span>
                </span>
              </button>
            </li>
          </ul>
        </template>

        <template v-if="showTracks">
          <div class="list-head">
            <button type="button" class="icon-btn" :aria-label="$t('spotify.allPlaylists')" @click="openList = null; filter = ''">
              <ArrowLeftIcon aria-hidden="true" />
            </button>
            <h2 class="section-title">{{ openList.name }}</h2>
            <a v-if="openList.url" class="icon-btn bare" :href="openList.url" target="_blank" rel="noopener" :aria-label="$t('spotify.openSpotify')">
              <ArrowTopRightOnSquareIcon aria-hidden="true" />
            </a>
          </div>

          <div class="filter">
            <MagnifyingGlassIcon aria-hidden="true" />
            <label class="visually-hidden" for="sp-filter">{{ $t('spotify.filter') }}</label>
            <input id="sp-filter" v-model="filter" class="input" type="search" :placeholder="$t('spotify.filter')" autocomplete="off" />
          </div>

          <div v-if="shown.length" class="tools">
            <span class="total">{{ plural(shown.length) }}<template v-if="loadingList"> …</template></span>
            <button type="button" class="btn btn-ghost small" @click="selectShown">
              {{ allShownSelected ? $t('spotify.unselectShown') : $t('spotify.selectShown') }}
            </button>
          </div>

          <p v-if="loadingList && !shown.length" class="empty-state">{{ $t('spotify.loading') }}</p>
          <p v-else-if="!shown.length" class="empty-state">{{ $t('spotify.empty') }}</p>

          <ul v-if="visible.length" class="list tracks">
            <li v-for="(s, i) in visible" :key="s.uri">
              <button
                type="button"
                class="row track"
                :class="{ on: selected.has(s.uri) }"
                :aria-pressed="selected.has(s.uri)"
                @click="toggle(s, i, $event)"
              >
                <span class="box">
                  <svg v-if="selected.has(s.uri)" viewBox="0 0 24 24" aria-hidden="true"><path d="m5.5 12.5 4.2 4.2 8.8-9.4" /></svg>
                </span>
                <span class="cover small">
                  <img v-if="s.cover" :src="s.cover" alt="" loading="lazy" />
                  <MusicalNoteIcon v-else aria-hidden="true" />
                </span>
                <span class="meta">
                  <strong>{{ s.name }}</strong>
                  <span>{{ s.artists }}<template v-if="s.album"> · {{ s.album }}</template></span>
                </span>
              </button>
            </li>
          </ul>

          <button v-if="shown.length > limit" type="button" class="btn btn-ghost more" @click="limit += PAGE">
            {{ $t('spotify.showMore', { n: shown.length - limit }) }}
          </button>
        </template>

        <p class="account">
          <template v-if="spotify.DEMO">{{ $t('spotify.demo') }} · </template>
          <template v-else-if="account">{{ $t('spotify.as', { name: account.display_name || account.id }) }} · </template>
          <button type="button" class="link" @click="disconnect">{{ $t('spotify.disconnect') }}</button>
        </p>
      </template>
    </main>

    <!-- Selection bubble + its options (placed from the top: no fixed `bottom:`). -->
    <div class="sel-backdrop" :class="{ open: selOpen }" aria-hidden="true" @click="selOpen = false" />
    <div class="sel-layer">
      <Transition name="bubble">
        <div v-if="count && tab === 'lists'" class="sel" :class="{ open: selOpen }">
          <ul class="sel-options" :inert="!selOpen">
            <li style="--i: 0">
              <button type="button" class="sel-opt" style="--tint: var(--sky)" :disabled="busy" @click="openPicker('add')">
                <span class="sel-ic"><QueueListIcon aria-hidden="true" /></span>{{ $t('spotify.addToPlaylist') }}
              </button>
            </li>
            <li style="--i: 1">
              <button type="button" class="sel-opt" style="--tint: var(--mint)" :disabled="busy" @click="openPicker('new')">
                <span class="sel-ic"><PlusIcon aria-hidden="true" /></span>{{ $t('spotify.newPlaylist') }}
              </button>
            </li>
            <li style="--i: 2">
              <button type="button" class="sel-opt" style="--tint: var(--rose)" :disabled="busy" @click="addToLiked">
                <span class="sel-ic"><HeartIcon aria-hidden="true" /></span>{{ $t('spotify.addToLiked') }}
              </button>
            </li>
            <li v-if="inOpenList.length" style="--i: 3">
              <button type="button" class="sel-opt" :class="{ confirm: removing }" style="--tint: var(--peach)" :disabled="busy" @click="remove">
                <span class="sel-ic"><TrashIcon aria-hidden="true" /></span>
                {{ removing ? $t('spotify.removeConfirm', { n: inOpenList.length }) : $t('spotify.remove') }}
              </button>
            </li>
            <li :style="{ '--i': inOpenList.length ? 4 : 3 }">
              <button type="button" class="sel-opt" style="--tint: var(--butter)" @click="clearSelection">
                <span class="sel-ic"><XMarkIcon aria-hidden="true" /></span>{{ $t('spotify.clear') }}
              </button>
            </li>
          </ul>
          <button
            type="button"
            class="sel-bubble"
            :style="{ '--tint': bubbleTint }"
            :aria-expanded="selOpen"
            :aria-label="selOpen ? $t('nav.close') : $t('spotify.selected', { n: count })"
            @click="selOpen = !selOpen"
          >
            <XMarkIcon v-if="selOpen" class="sel-x" aria-hidden="true" />
            <span v-else :key="count" class="sel-n">{{ count }}</span>
          </button>
        </div>
      </Transition>
    </div>

    <BottomSheet
      :open="!!picking"
      :title="picking === 'new' ? $t('spotify.newPlaylist') : $t('spotify.addToPlaylist')"
      @close="picking = false"
    >
      <p class="picked">{{ $t('spotify.selected', { n: count }) }}</p>
      <form v-if="picking === 'new'" class="new-list" @submit.prevent="createAndAdd">
        <label class="visually-hidden" for="sp-new">{{ $t('spotify.newName') }}</label>
        <input id="sp-new" v-model="newName" class="input" maxlength="100" :placeholder="$t('spotify.newName')" autocomplete="off" autofocus />
        <button type="submit" class="btn btn-primary" :disabled="busy || !newName.trim()">{{ $t('spotify.create') }}</button>
      </form>
      <ul v-else class="targets">
        <li v-if="!playlists" class="empty-state">{{ $t('spotify.loading') }}</li>
        <li v-else-if="!pickable.length" class="empty-state">{{ $t('spotify.noPlaylists') }}</li>
        <li v-for="p in pickable" :key="p.id">
          <button type="button" class="target" :disabled="busy" @click="addTo(p)">
            <span class="cover small">
              <img v-if="p.cover" :src="p.cover" alt="" loading="lazy" />
              <QueueListIcon v-else aria-hidden="true" />
            </span>
            <span class="meta">
              <strong>{{ p.name }}</strong>
              <span v-if="p.count !== null">{{ plural(p.count) }}</span>
            </span>
          </button>
        </li>
      </ul>
    </BottomSheet>

    <PhoneMenu v-if="showMenu" />
    <MusicIntro v-if="intro" @done="intro = false" />
  </div>
</template>

<style scoped>
/* Its own page outside the app shell, like /music: the window scrolls. */
.spotify {
  --dock-gap: max(14px, env(safe-area-inset-bottom));
  position: relative;
  min-height: var(--app-h);
  padding: max(16px, var(--top-inset)) 0 calc(72px + env(safe-area-inset-bottom));
}

/* Room under the list for the selection bar / menu button. */
.spotify.has-bar,
.spotify.with-menu {
  padding-bottom: calc(var(--dock-gap) + 96px);
}

.top {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 12px;
  padding: 0 18px;
}

.brand {
  grid-column: 2;
  margin: 0;
  font-size: 1.5rem;
}

.home {
  color: inherit;
  text-decoration: none;
}

.toggle {
  justify-self: end;
}

.page {
  margin: 0 auto;
  padding-top: 24px;
}

.note {
  margin: 0;
  padding: 12px 16px;
  border-radius: var(--r-ctl);
  background: var(--glass);
  background-color: color-mix(in srgb, var(--mint) var(--wash-strong), var(--surface));
  backdrop-filter: var(--blur);
  font-size: 0.92rem;
  font-weight: 600;
}

.note.bad {
  background-color: color-mix(in srgb, var(--peach) var(--wash-strong), var(--surface));
}

.intro {
  display: grid;
  justify-items: center;
  gap: 16px;
  padding: 28px 22px;
  text-align: center;
}

.intro .page-sub {
  margin: 0;
}

.intro-icon {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  border-radius: var(--r-ctl);
  background: var(--gloss), var(--mint);
  color: var(--ink);
  transform: rotate(-6deg);
}

.intro-icon svg {
  width: 28px;
  height: 28px;
}

.segmented {
  width: 100%;
}

/* ---------- Rows ---------- */
.list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 8px 12px 8px 8px;
  border: 0;
  border-radius: var(--r-ctl);
  background: var(--glass);
  backdrop-filter: var(--blur);
  box-shadow: var(--card-shadow), inset 0 0 0 1px var(--card-edge);
  color: var(--fg);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.2s, transform 0.25s var(--spring);
}

.row:active {
  transform: scale(0.985);
}

.row:focus-visible {
  outline: 2px solid var(--link);
  outline-offset: 2px;
}

.track {
  grid-template-columns: 30px 44px minmax(0, 1fr);
  padding-left: 12px;
}

.track.on {
  background-color: color-mix(in srgb, var(--mint) var(--wash), var(--surface));
}

/* Long lists: one row per line, tighter than other lists. */
.tracks {
  gap: 4px;
  padding: 6px;
  border-radius: var(--r-card);
  background: var(--glass);
  backdrop-filter: var(--blur);
  box-shadow: var(--card-shadow), inset 0 0 0 1px var(--card-edge);
}

/* Hundreds of rows: one sheet of glass under all of them instead of a blur each. */
.tracks .row {
  background: transparent;
  backdrop-filter: none;
  box-shadow: none;
}

.tracks .row.on {
  background: color-mix(in srgb, var(--mint) var(--wash-strong), transparent);
}

.box {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border: 2px solid color-mix(in srgb, var(--fg) 24%, transparent);
  border-radius: 50%;
  color: #ffffff;
  transition: background-color 0.2s, transform 0.25s var(--spring);
}

.on .box {
  border: 0;
  background: var(--tick);
  animation: pop 0.4s var(--spring);
}

.box svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.cover {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  overflow: hidden;
  border-radius: var(--r-ctl);
  background: var(--gloss), var(--mint);
  color: var(--ink);
}

.cover.liked {
  background: var(--gloss), var(--rose);
}

.cover.small {
  width: 44px;
  height: 44px;
  border-radius: 12px;
}

.cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover svg {
  width: 22px;
  height: 22px;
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
  font-size: 0.86rem;
  font-weight: 500;
}

@media (hover: hover) {
  .row:hover:not(.on) {
    background-color: var(--line);
  }
}

/* ---------- Above the list ---------- */
.list-head {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
}

.list-head .section-title {
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.filter {
  position: relative;
}

.filter svg {
  position: absolute;
  top: 50%;
  left: 16px;
  width: 20px;
  height: 20px;
  color: var(--muted);
  transform: translateY(-50%);
  pointer-events: none;
}

.filter .input {
  padding-left: 46px;
}

.tools {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.total {
  color: var(--muted);
  font-size: 0.9rem;
  font-weight: 700;
}

.btn.small {
  height: 38px;
  padding: 0 16px;
  font-size: 0.88rem;
}

.more {
  width: 100%;
}

.account {
  margin: 8px 0 0;
  color: var(--muted);
  font-size: 0.86rem;
  font-weight: 500;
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

/* ---------- Selection bubble ---------- */
.sel-backdrop {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 52;
  width: 100vw;
  height: var(--app-h);
  background: var(--backdrop);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.3s ease;
}

.sel-backdrop.open {
  opacity: 1;
  pointer-events: auto;
}

.sel-layer {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 54;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: flex-start;
  width: 100vw;
  height: var(--app-h);
  padding: 0 max(16px, env(safe-area-inset-right)) var(--dock-gap) max(16px, env(safe-area-inset-left));
  pointer-events: none;
}

.sel {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  max-width: 100%;
}

/* Options: nearest the bubble first (column-reverse), each in its own bubble; they rise out of it one after
   another and all drop back at once. */
.sel-options {
  display: flex;
  flex-direction: column-reverse;
  align-items: flex-start;
  gap: 8px;
  max-width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;
}

.sel-options li {
  max-width: 100%;
  opacity: 0;
  transform: translateY(calc(24px + var(--i) * 12px)) scale(0.5);
  transform-origin: 32px 100%;
  transition: opacity 0.12s ease, transform 0.2s ease;
}

.sel.open .sel-options li {
  opacity: 1;
  transform: none;
  pointer-events: auto;
  transition:
    opacity 0.25s ease calc(var(--i) * 0.045s),
    transform 0.5s var(--spring) calc(var(--i) * 0.045s);
}

.sel-opt {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  max-width: 100%;
  height: 52px;
  padding: 0 20px 0 8px;
  border: 0;
  border-radius: var(--r-ctl);
  background: var(--glass);
  backdrop-filter: var(--blur);
  box-shadow: var(--float-shadow), inset 0 0 0 1px var(--card-edge);
  color: var(--fg);
  font: inherit;
  font-size: 0.98rem;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition: transform 0.25s var(--spring), background-color 0.2s;
}

.sel-opt:active {
  transform: scale(0.95);
}

.sel-opt:disabled {
  opacity: 0.6;
}

.sel-opt.confirm {
  background: var(--gloss), var(--tint);
  color: var(--ink);
}

.sel-ic {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--gloss), var(--tint);
  color: var(--ink);
}

.sel-ic svg {
  width: 19px;
  height: 19px;
  stroke-width: 2;
}

/* The bubble: same size as the menu button, pastel of the moment, ink count. */
.sel-bubble {
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--gloss), var(--tint);
  box-shadow: var(--float-shadow), var(--gloss-rim);
  color: var(--ink);
  pointer-events: auto;
  cursor: pointer;
  transition: background-color 0.35s ease, transform 0.3s var(--spring);
}

.sel-bubble:active {
  transform: scale(0.86);
}

.sel-n {
  font-family: var(--font-display);
  font-size: 1.45rem;
  font-weight: 800;
  letter-spacing: -0.04em;
  animation: pop 0.4s var(--spring) backwards;
}

.sel-x {
  width: 26px;
  height: 26px;
  stroke-width: 2.2;
  animation: pop 0.35s var(--spring) backwards;
}

.bubble-enter-active {
  transition: opacity 0.2s ease, transform 0.5s var(--spring);
}

.bubble-leave-active {
  transition: opacity 0.18s ease, transform 0.2s ease;
}

.bubble-enter-from,
.bubble-leave-to {
  opacity: 0;
  transform: scale(0.4);
  transform-origin: 32px 100%;
}

/* ---------- Add to… sheet ---------- */
.picked {
  margin: 0 0 12px;
  color: var(--muted);
  font-weight: 700;
}

.new-list {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px;
  margin-bottom: 14px;
}

.targets {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.target {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 6px 12px 6px 6px;
  border: 0;
  border-radius: var(--r-ctl);
  background: var(--surface-2);
  color: var(--fg);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.2s, transform 0.25s var(--spring);
}

.target:active {
  transform: scale(0.98);
}

@media (hover: hover) {
  .target:hover {
    background: var(--line);
  }
}
</style>
