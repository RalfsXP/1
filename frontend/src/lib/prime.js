import { watch } from 'vue'
import { user } from './auth'
import { loadEvents } from './events'
import { loadRange } from './goals'
import { addDays, parseISO, periodEnd, periodStart } from './periods'
import { todayISO } from './timeLeft'

/** What the Overview shows: this year, widened to whole weeks and the last 8 days. */
export function overviewRange(iso = todayISO.value) {
  const d = parseISO(iso)
  const from = [periodStart('year', d), periodStart('week', d), addDays(d, -8)].reduce((a, b) => (a < b ? a : b))
  const to = [periodEnd('year', d), periodEnd('week', d)].reduce((a, b) => (a > b ? a : b))
  return { from, to }
}

const MAX_WAIT = 2000
let primed = null
watch(user, (next) => !next && (primed = null))

/**
 * Load goals + events before the first signed-in page shows, so it appears complete instead of filling in piece by piece.
 * Never holds the app back for longer than MAX_WAIT; a failed load is retried by the views themselves.
 */
export function prime(userId) {
  if (primed === userId) return
  primed = userId
  const { from, to } = overviewRange()
  return Promise.race([
    Promise.allSettled([loadRange(from, to), loadEvents()]),
    new Promise((resolve) => setTimeout(resolve, MAX_WAIT)),
  ])
}
