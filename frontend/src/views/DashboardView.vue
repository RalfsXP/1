<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { CheckIcon, FireIcon } from '@heroicons/vue/20/solid'
import { Cog6ToothIcon } from '@heroicons/vue/24/outline'
import AnimatedList from '@/components/AnimatedList.vue'
import ConfettiBurst from '@/components/ConfettiBurst.vue'
import EventItem from '@/components/EventItem.vue'
import Fold from '@/components/Fold.vue'
import GoalItem from '@/components/GoalItem.vue'
import HoldHint from '@/components/HoldHint.vue'
import ProgressMeter from '@/components/ProgressMeter.vue'
import ScenePage from '@/components/ScenePage.vue'
import SegmentedControl from '@/components/SegmentedControl.vue'
import StatColumns from '@/components/StatColumns.vue'
import { user } from '@/lib/auth'
import { hello } from '@/lib/buddy'
import { newEvent, newGoal, useAdd } from '@/lib/editor'
import { compareOccurrences as compareEvents, dayUnit, events, loadEvents, nextOccurrence } from '@/lib/events'
import { compareOccurrences, lastTick, loadRange, occurrencesBetween, refreshTick, tickCount } from '@/lib/goals'
import { t } from '@/lib/i18n'
import { addDays, parseISO, periodLabel, periodStart, toISO, weekdayName } from '@/lib/periods'
import { overviewRange } from '@/lib/prime'
import { now, todayISO } from '@/lib/timeLeft'

/*
 * Home: how today is going (the character says it), today's daily goals or the longer ones, what was left behind,
 * the next events, the streak and the last 7 days. "Today" follows the shared clock, so the page stays right past midnight.
 */
const todayDate = computed(() => parseISO(todayISO.value))
const yesterdayISO = computed(() => toISO(addDays(todayDate.value, -1)))

const range = computed(() => overviewRange(todayISO.value))

const loaded = ref(false)
const failed = ref(false)
watch(
  () => [toISO(range.value.from) + toISO(range.value.to), refreshTick.value],
  () =>
    loadRange(range.value.from, range.value.to)
      .then(() => (failed.value = false))
      .catch(() => (failed.value = true))
      .finally(() => (loaded.value = true)),
  { immediate: true },
)

const occurrences = computed(() => occurrencesBetween(range.value.from, range.value.to))

/** Occurrences that are "now": this day/week/month/year, or a custom period covering today. */
const current = computed(() =>
  occurrences.value.filter((o) =>
    o.goal.period === 'custom'
      ? o.start <= todayISO.value && o.end >= todayISO.value
      : o.start === toISO(periodStart(o.goal.period, todayDate.value)),
  ),
)

/**
 * Overdue: one-off goals past their deadline (until done), plus repeating goals missed in the
 * last 7 days — older misses of a habit would just pile up (a daily goal since January = hundreds).
 */
const OVERDUE_WINDOW = 7 * 24 * 3600 * 1000
const overdue = computed(() =>
  occurrences.value.filter((o) => {
    const due = o.deadline.getTime()
    if (o.done || due >= now.value) return false
    return !o.goal.repeats || now.value - due <= OVERDUE_WINDOW
  }),
)

/** Daily goals of one day: { open, done, total }. */
function dayGoals(iso) {
  const items = occurrences.value.filter((o) => o.goal.period === 'day' && o.start === iso)
  return { open: items.filter((o) => !o.done), done: items.filter((o) => o.done), total: items.length }
}
const today = computed(() => dayGoals(todayISO.value))
const yesterday = computed(() => dayGoals(yesterdayISO.value))

/* The list: today's daily goals, or the week / month / year / custom goals running now. */
const tab = ref('habits')
const tabs = ['habits', 'longer'].map((value) => ({ value, label: t(`dashboard.${value}`) }))
const longer = computed(() => {
  const items = current.value.filter((o) => o.goal.period !== 'day')
  return { open: items.filter((o) => !o.done), done: items.filter((o) => o.done), total: items.length }
})
const list = computed(() => (tab.value === 'habits' ? today.value : longer.value))

/** Left behind: overdue one-off goals first (real tasks), then habits missed in the last few days, newest first. */
const late = computed(() => {
  const running = new Set(current.value.map((o) => o.key))
  const items = overdue.value.filter((o) => !running.has(o.key))
  return [
    ...items.filter((o) => !o.goal.repeats).sort(compareOccurrences),
    ...items.filter((o) => o.goal.repeats).sort((a, b) => b.deadline - a.deadline),
  ].slice(0, 6)
})

/* Activity: goals ticked off on each of the last 7 days. */
const completedByDay = computed(() => {
  const map = {}
  for (const o of occurrences.value) if (o.completedAt) map[toISO(o.completedAt)] = (map[toISO(o.completedAt)] ?? 0) + 1
  return map
})

const activity = computed(() =>
  Array.from({ length: 7 }, (_, i) => {
    const date = addDays(todayDate.value, i - 6)
    const value = completedByDay.value[toISO(date)] ?? 0
    return { key: toISO(date), label: weekdayName(date, true), value, tip: t('dashboard.completedCount', { n: value }) }
  }),
)
const activityTotal = computed(() => activity.value.reduce((sum, d) => sum + d.value, 0))

/**
 * Streak: days in a row on which every daily goal was done (days without daily goals don't break it).
 * Today counts once it's complete; until then the streak runs up to yesterday. Looks back over the
 * loaded range (from 1 January or a week back, whichever is earlier).
 */
const dailyByDay = computed(() => {
  const map = {}
  for (const o of occurrences.value) if (o.goal.period === 'day') (map[o.start] ??= []).push(o)
  return map
})
const dayComplete = (iso) => {
  const items = dailyByDay.value[iso]
  return items?.length ? items.every((o) => o.done) : null // null = nothing planned
}
const streak = computed(() => {
  let n = 0
  let d = todayDate.value
  if (dayComplete(todayISO.value) !== true) d = addDays(d, -1)
  for (const stop = range.value.from; d >= stop; d = addDays(d, -1)) {
    const state = dayComplete(toISO(d))
    if (state === false) break
    if (state) n++
  }
  return n
})
const streakWeek = computed(() =>
  Array.from({ length: 7 }, (_, i) => {
    const iso = toISO(addDays(todayDate.value, i - 6))
    return { iso, state: dayComplete(iso) }
  }),
)

/* Coming up: the next three events. */
loadEvents().catch(() => {})
const upcoming = computed(() =>
  events.value
    .map((event) => ({ key: event.id, event, date: nextOccurrence(event, todayISO.value) }))
    .filter((o) => o.date)
    .sort(compareEvents)
    .slice(0, 3),
)
const firstName = computed(() => user.value?.name?.split(' ')[0] ?? '')

useAdd({
  goal: () => newGoal({ period: tab.value === 'habits' ? 'day' : 'week', date: todayISO.value }),
  event: () => newEvent({ date: todayISO.value }),
})

/* The character says hello first, then how the day is going. */
const greeting = ref(true)
const timer = setTimeout(() => (greeting.value = false), 3600)
onBeforeUnmount(() => clearTimeout(timer))

const say = computed(() => {
  if (greeting.value) return hello(firstName.value)
  const { open, done, total } = today.value
  if (total && !open.length) return t('buddy.allDone')
  if (open.length === 1) return t('buddy.last')
  if (open.length) return t(done.length ? 'buddy.going' : 'buddy.start', { n: open.length })
  return late.value.length ? t('buddy.late', { n: late.value.length }) : t('buddy.nothing')
})

// The last goal of the day was just ticked off.
const burst = ref(0)
watch(tickCount, () => {
  if (!today.value.open.length && today.value.done.some((o) => o.key === lastTick.key)) burst.value++
}, { flush: 'post' })
</script>

<template>
  <ScenePage tall greet :title="$t('dashboard.day')" :sub="periodLabel('day', todayISO)" :say="say">
    <template #corner>
      <span class="streak num" :title="$t('dashboard.daysInRow')"><FireIcon aria-hidden="true" />{{ streak }}<span class="visually-hidden">{{ $t('dashboard.daysInRow') }}</span></span>
      <RouterLink :to="{ name: 'settings' }" class="icon-btn on-sky" :aria-label="$t('nav.settings')"><Cog6ToothIcon aria-hidden="true" /></RouterLink>
    </template>
    <template #hero>
      <p class="score">
        <strong :key="today.done.length" class="num">{{ today.done.length }}<small>/{{ today.total }}</small></strong>
        <span>{{ $t('dashboard.doneToday') }}</span>
      </p>
    </template>

    <p v-if="failed" class="note bad" role="alert">{{ $t('auth.errorGeneric') }}</p>

    <section class="section">
      <SegmentedControl v-model="tab" :options="tabs" :label="$t('nav.goals')" />
      <HoldHint v-if="list.total" />
      <AnimatedList v-if="list.open.length" :key="tab">
        <GoalItem v-for="occ in list.open" :key="occ.key" :occurrence="occ" />
      </AnimatedList>
      <p v-else-if="loaded && !failed && !list.total" class="empty-state">{{ $t(tab === 'habits' ? 'dashboard.noHabits' : 'dashboard.noLonger') }}</p>
      <Fold v-if="list.done.length" :key="`done-${tab}`" open :title="$t('goal.completed')" :count="list.done.length">
        <AnimatedList>
          <GoalItem v-for="occ in list.done" :key="occ.key" :occurrence="occ" />
        </AnimatedList>
      </Fold>
    </section>

    <section v-if="late.length" class="section">
      <h2 class="section-title">{{ $t('dashboard.catchUp') }}</h2>
      <AnimatedList>
        <GoalItem v-for="occ in late" :key="occ.key" :occurrence="occ" />
      </AnimatedList>
    </section>

    <section class="section">
      <header class="section-head">
        <h2 class="section-title">{{ $t('dashboard.upcoming') }}</h2>
        <RouterLink class="link" :to="{ name: 'events' }">{{ $t('events.title') }}</RouterLink>
      </header>
      <AnimatedList v-if="upcoming.length">
        <EventItem v-for="occ in upcoming" :key="occ.key" :occurrence="occ" />
      </AnimatedList>
      <p v-else class="empty-state">{{ $t('dashboard.noUpcoming') }}</p>
    </section>

    <div class="cards">
      <section class="card">
        <h2 class="section-title">{{ $t('dashboard.streak') }}</h2>
        <p class="big num">{{ streak }} <small>{{ dayUnit(streak) }}</small></p>
        <div class="week" aria-hidden="true">
          <i v-for="d in streakWeek" :key="d.iso" :class="{ on: d.state }"><CheckIcon v-if="d.state" /></i>
        </div>
      </section>
      <RouterLink class="card" :to="{ name: 'goals', params: { period: 'daily' }, query: { date: yesterdayISO } }">
        <h2 class="section-title">{{ $t('dashboard.yesterday') }}</h2>
        <p class="big num">{{ yesterday.done.length }}<small>/{{ yesterday.total }}</small></p>
        <ProgressMeter plain :done="yesterday.done.length" :total="yesterday.total" />
      </RouterLink>
      <section class="card chart">
        <header class="section-head">
          <h2 class="section-title">{{ $t('dashboard.activity') }}</h2>
          <span class="hint num">{{ $t('dashboard.completedCount', { n: activityTotal }) }}</span>
        </header>
        <StatColumns :items="activity" :highlight="todayISO" />
      </section>
    </div>

    <ConfettiBurst :burst="burst" />
  </ScenePage>
</template>

<style scoped>
.streak {
  display: flex;
  align-items: center;
  gap: 5px;
  height: 44px;
  padding: 0 15px 0 11px;
  border-radius: 22px;
  background: rgb(16 40 48 / 0.34);
  font-size: 1.05rem;
  font-weight: 800;
}

.streak svg {
  width: 21px;
  height: 21px;
  color: #ffc766;
}

/* On the hill, left of her. */
.score {
  position: absolute;
  bottom: 54px;
  left: 18px;
  display: grid;
  margin: 0;
  padding: 10px 18px 12px;
  border-radius: 24px;
  background: rgb(24 44 18 / 0.5);
  color: #ffffff;
  font-size: 0.92rem;
  font-weight: 700;
  animation: rise 0.6s 0.2s var(--ease) backwards;
}

.score strong {
  font-size: 2.9rem;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.03em;
  animation: pop 0.45s var(--spring);
}

.score small {
  font-size: 1.6rem;
  letter-spacing: -0.02em;
}

.cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.card {
  display: grid;
  gap: 10px;
  align-content: start;
  color: var(--fg);
  text-decoration: none;
  transition: transform 0.3s var(--spring);
}

a.card:active {
  transform: scale(0.97);
}

.chart {
  grid-column: 1 / -1;
  gap: 18px;
}

.big {
  margin: 0;
  font-size: 2.3rem;
  font-weight: 800;
  line-height: 1.05;
  letter-spacing: -0.025em;
}

.big small {
  color: var(--muted);
  font-size: 1.1rem;
  font-weight: 700;
  letter-spacing: 0;
}

.week {
  display: flex;
  gap: 4px;
}

.week i {
  display: grid;
  flex: 1;
  place-items: center;
  max-width: 22px;
  height: 14px;
  border-radius: 7px;
  background: var(--soft-2);
  color: var(--on-accent);
}

.week i.on {
  background: var(--accent);
}

.week svg {
  width: 12px;
  height: 12px;
}

@media (min-width: 860px) {
  .score {
    position: static;
  }
}
</style>
