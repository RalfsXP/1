import { computed, reactive, ref, watch } from 'vue'
import api from './api'
import { user } from './auth'
import { occurrencesIn, toISO } from './periods'

/*
 * Goal store shared by the calendar and the category pages. Goals are cached
 * by id; each view loads the date range it shows and derives occurrences.
 */

export const PRIORITIES = ['low', 'high', 'important']
const PRIORITY_RANK = { important: 0, high: 1, low: 2 }

/** Badge colour presets (names: lang `colors`); any other hex is allowed. */
export const SWATCHES = ['#b35e1c', '#8f6f10', '#4f7d3a', '#3f7f77', '#3f78a3', '#b5556a', '#7d64a8', '#7f7566']

/** Built-in category look. The keys mirror config/goals.php default_styles (every period + events needs one). */
const DEFAULT_STYLES = {
  day: { color: '#b35e1c', icon: 'sun' },
  week: { color: '#8f6f10', icon: 'bolt' },
  month: { color: '#3f7f77', icon: 'star' },
  year: { color: '#4f7d3a', icon: 'trophy' },
  custom: { color: '#7d64a8', icon: 'flag' },
  // Not a period: the default badge for events.
  event: { color: '#b5556a', icon: 'calendar' },
}

/** Presets of earlier designs show as today's twin; stored data is untouched and custom colours stay as picked. */
const LEGACY = {
  // v2.3
  '#7a68d8': '#7d64a8',
  '#2e9367': '#4f7d3a',
  '#d9662f': '#b35e1c',
  '#c98a0e': '#8f6f10',
  '#3a82c9': '#3f78a3',
  '#cf4f7d': '#b5556a',
  '#1f94a0': '#3f7f77',
  '#5b6673': '#7f7566',
  // v1.8
  '#cbbcff': '#7d64a8',
  '#bdebc9': '#4f7d3a',
  '#ffc9a6': '#b35e1c',
  '#ffe27a': '#8f6f10',
  '#c2e1ff': '#3f78a3',
  '#ffbfd0': '#b5556a',
  '#8b74ff': '#7d64a8',
  '#17171c': '#7f7566',
  // v1.6
  '#489fb5': '#3f7f77',
  '#82c0cc': '#3f78a3',
  '#16697a': '#3f7f77',
  '#ffa62b': '#8f6f10',
  '#e5604d': '#b5556a',
  '#c98a12': '#b35e1c',
  '#7fa98a': '#4f7d3a',
  '#0a2128': '#7f7566',
}
export const paletteColor = (hex) => (hex ? (LEGACY[hex.toLowerCase()] ?? hex) : hex)

const cache = reactive(new Map())

const allGoals = computed(() => [...cache.values()])

function upsert(goal) {
  cache.set(goal.id, goal)
  return goal
}

/**
 * A range load only knows completions inside [from, to]; keep the ones the
 * cache already has outside it so other views don't lose their ticks.
 */
function upsertWindow(goal, from, to) {
  const cached = cache.get(goal.id)
  if (cached?.completed_at) {
    const outside = Object.entries(cached.completed_at).filter(([d]) => d < from || d > to)
    goal.completed_at = { ...Object.fromEntries(outside), ...goal.completed_at }
    goal.completed_on = Object.keys(goal.completed_at).sort()
  }
  return upsert(goal)
}

/* Range loads: one request per range at a time, and none again while it's fresh. */
const FRESH_MS = 30_000
const loads = new Map() // "from|to" -> { at, pending, promise }

/** Bumped when the window regains focus; views watch it to refresh stale ranges. */
export const refreshTick = ref(0)
addEventListener('focus', () => refreshTick.value++)

/** Fetch every goal with an occurrence in [from, to] (deduplicated, cached for 30 s). */
export function loadRange(from, to) {
  const [f, t] = [toISO(from), toISO(to)]
  const key = `${f}|${t}`
  const hit = loads.get(key)
  if (hit && (hit.pending || Date.now() - hit.at < FRESH_MS)) return hit.promise
  // Inside a range that was just loaded (the Overview loads the whole year): nothing to fetch.
  for (const [k, load] of loads) {
    const [lo, hi] = k.split('|')
    if (lo <= f && hi >= t && !load.pending && Date.now() - load.at < FRESH_MS) return load.promise
  }

  const entry = { at: 0, pending: true }
  entry.promise = api
    .get('/goals', { params: { from: f, to: t } })
    .then(({ data }) => {
      data.forEach((goal) => upsertWindow(goal, f, t))
      Object.assign(entry, { at: Date.now(), pending: false })
      return data
    })
    .catch((e) => {
      loads.delete(key)
      throw e
    })
  loads.set(key, entry)
  return entry.promise
}

// Signing out (or in as someone else) must never show the previous account's goals.
watch(user, (next, prev) => {
  if (!next || next.id !== prev?.id) {
    cache.clear()
    loads.clear()
  }
})

/** Occurrences of cached goals in [from, to], optionally of one period, sorted for display. */
export function occurrencesBetween(from, to, period = null) {
  return allGoals.value
    .filter((g) => !period || g.period === period)
    .flatMap((g) => occurrencesIn(g, from, to))
    .sort(compareOccurrences)
}

/** Open before done, then Important → High → Low, then soonest deadline. */
export function compareOccurrences(a, b) {
  return (
    a.done - b.done ||
    PRIORITY_RANK[a.goal.priority] - PRIORITY_RANK[b.goal.priority] ||
    a.deadline - b.deadline ||
    a.goal.title.localeCompare(b.goal.title)
  )
}

export async function createGoal(payload) {
  const { data } = await api.post('/goals', payload)
  return upsert(data)
}

export async function updateGoal(id, payload) {
  const { data } = await api.patch(`/goals/${id}`, payload)
  return upsert(data)
}

export async function deleteGoal(id) {
  await api.delete(`/goals/${id}`)
  cache.delete(id)
}

// Latest toggle per occurrence: a slower, older response must not overwrite a newer tap.
const toggleSeq = new Map()

/** The occurrence ticked off last and when: rows play the check animation only for a real tick, not on every render. */
export const lastTick = { key: null, at: 0 }
export const justTicked = (key) => lastTick.key === key && performance.now() - lastTick.at < 1200

/** Goes up with every goal ticked off; the character cheers on it (lib/buddy.js). */
export const tickCount = ref(0)

/** Tick or untick one occurrence; the UI updates first and rolls back on failure. */
export async function setDone(occurrence, done) {
  if (done) {
    Object.assign(lastTick, { key: occurrence.key, at: performance.now() })
    tickCount.value++
  }
  const goal = cache.get(occurrence.goal.id)
  const seq = (toggleSeq.get(occurrence.key) ?? 0) + 1
  toggleSeq.set(occurrence.key, seq)
  const isLatest = () => toggleSeq.get(occurrence.key) === seq
  const before = { on: goal.completed_on, at: goal.completed_at }
  const at = { ...before.at }
  if (done) at[occurrence.start] = new Date().toISOString()
  else delete at[occurrence.start]
  goal.completed_at = at
  goal.completed_on = done
    ? [...new Set([...before.on, occurrence.start])]
    : before.on.filter((d) => d !== occurrence.start)
  try {
    const url = `/goals/${goal.id}/completions/${occurrence.start}`
    const { data } = done ? await api.put(url) : await api.delete(url)
    if (isLatest()) upsert(data)
  } catch (e) {
    if (!isLatest()) return
    goal.completed_on = before.on
    goal.completed_at = before.at
    throw e
  }
}

/** What a row or calendar chip does when its check is pressed. */
export const toggleDone = (occurrence) => setDone(occurrence, !occurrence.done).catch(() => {})

/* ---------- Badge styles ---------- */

export function categoryStyle(period) {
  const style = { ...DEFAULT_STYLES[period], ...user.value?.goal_styles?.[period] }
  return { ...style, color: paletteColor(style.color) }
}

/** A goal's badge: its own colour/icon, else its category's. */
export function badgeFor(goal) {
  const base = categoryStyle(goal.period)
  return { color: paletteColor(goal.badge_color) ?? base.color, icon: goal.badge_icon ?? base.icon }
}

export async function saveCategoryStyle(period, style) {
  const { data } = await api.put('/user/goal-styles', { [period]: style })
  user.value = data
}
