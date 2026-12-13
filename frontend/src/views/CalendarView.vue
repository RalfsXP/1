<script setup>
import { computed, ref, watch } from 'vue'
import AnimatedList from '@/components/AnimatedList.vue'
import CalendarMonth from '@/components/CalendarMonth.vue'
import CalendarWeek from '@/components/CalendarWeek.vue'
import DateArrows from '@/components/DateArrows.vue'
import EventItem from '@/components/EventItem.vue'
import GoalBadge from '@/components/GoalBadge.vue'
import GoalItem from '@/components/GoalItem.vue'
import HoldHint from '@/components/HoldHint.vue'
import ScenePage from '@/components/ScenePage.vue'
import SegmentedControl from '@/components/SegmentedControl.vue'
import { editGoal, newEvent, newGoal, useAdd } from '@/lib/editor'
import { eventOccurrences, loadEvents } from '@/lib/events'
import { badgeFor, loadRange, occurrencesBetween, refreshTick, toggleDone } from '@/lib/goals'
import { t } from '@/lib/i18n'
import { touchUI } from '@/lib/input'
import {
  PERIODS,
  addDays,
  isoWeek,
  parseISO,
  periodEnd,
  periodLabel,
  periodStart,
  rangeLabel,
  shiftPeriod,
  toISO,
} from '@/lib/periods'
import { usePress } from '@/lib/press'
import { todayISO } from '@/lib/timeLeft'

/*
 * Calendar: a Month board (with the selected day's panel) or a Week board, switched in the
 * header and remembered. One selected day drives both: paging moves it, picking a day follows it.
 */
const VIEW_KEY = 'merkis-cal-view'
const view = ref('month')
try {
  if (localStorage.getItem(VIEW_KEY) === 'week') view.value = 'week'
} catch {
  // Storage unavailable: start on the month.
}
watch(view, (v) => {
  try {
    localStorage.setItem(VIEW_KEY, v)
  } catch {
    // Not remembered, still works.
  }
})

const monthOf = (iso) => toISO(periodStart('month', iso))
const weekOf = (iso) => toISO(periodStart('week', iso))

const selected = ref(todayISO.value)
const month = ref(monthOf(selected.value))
const weekStart = ref(weekOf(selected.value))

// Picking a day anywhere moves both boards to it.
watch(selected, (iso) => {
  if (monthOf(iso) !== month.value) month.value = monthOf(iso)
  if (weekOf(iso) !== weekStart.value) weekStart.value = weekOf(iso)
})

/** Page the current board; the selection moves into the new page (today if it's there, else its first day). */
function go(n) {
  if (view.value === 'month') {
    const m = toISO(shiftPeriod('month', month.value, n))
    selected.value = monthOf(todayISO.value) === m ? todayISO.value : m
  } else {
    const w = toISO(addDays(parseISO(weekStart.value), 7 * n))
    selected.value = weekOf(todayISO.value) === w ? todayISO.value : w
  }
}

const isCurrent = computed(() =>
  view.value === 'month' ? month.value === monthOf(todayISO.value) : weekStart.value === weekOf(todayISO.value),
)

function goToday() {
  selected.value = todayISO.value
}

// A week number in the month grid opens that week.
function openWeek(monday) {
  selected.value = weekOf(todayISO.value) === monday ? todayISO.value : monday
  view.value = 'week'
}

/* ---------- Data ---------- */
// Month: the visible grid (Monday before the 1st to the Sunday after the last day). Week: that week.
const range = computed(() =>
  view.value === 'month'
    ? { from: periodStart('week', month.value), to: periodEnd('week', periodEnd('month', month.value)) }
    : { from: parseISO(weekStart.value), to: addDays(parseISO(weekStart.value), 6) },
)

watch([range, refreshTick], ([{ from, to }]) => loadRange(from, to).catch(() => {}), { immediate: true })
loadEvents().catch(() => {})

const occurrences = computed(() => occurrencesBetween(range.value.from, range.value.to))
const events = computed(() => eventOccurrences(toISO(range.value.from), toISO(range.value.to)))
const dayEvents = computed(() => events.value.filter((o) => o.date === selected.value))

/** The selected day's goals, grouped: that day, its week, month, year and any custom period covering it. */
const groups = computed(() =>
  PERIODS.map((period) => {
    const start = toISO(periodStart(period, selected.value))
    const items = occurrences.value.filter((o) =>
      o.goal.period === period &&
      (period === 'custom' ? o.start <= selected.value && o.end >= selected.value : o.start === start),
    )
    return { period, items }
  }).filter((g) => g.items.length),
)

/** Longer goals over the board: month view = month, year, custom; week view = week, month, custom. */
const strip = computed(() => {
  const from = toISO(range.value.from)
  const to = toISO(range.value.to)
  const anchor = view.value === 'month' ? month.value : weekStart.value
  return occurrences.value.filter((o) => {
    if (o.goal.period === 'custom') return o.start <= to && o.end >= from
    if (o.goal.period === 'month') return o.start === monthOf(anchor)
    if (o.goal.period === 'year') return view.value === 'month' && o.start === `${anchor.slice(0, 4)}-01-01`
    if (o.goal.period === 'week') return view.value === 'week' && o.start === weekStart.value
    return false
  })
})

// Strip badges: desktop click edits; touch tap ticks off, hold edits (same as goal rows).
const press = usePress({ onTap: toggleDone, onHold: editGoal })
const onBadge = (e, occ) => (touchUI.value ? press.click(e, occ) : editGoal(occ))

/* ---------- Header ---------- */
const title = computed(() =>
  view.value === 'month'
    ? t('common.months')[parseISO(month.value).getMonth()]
    : rangeLabel(weekStart.value, toISO(addDays(parseISO(weekStart.value), 6))),
)
const chip = computed(() =>
  view.value === 'month' ? month.value.slice(0, 4) : t('calendar.week', { n: isoWeek(parseISO(weekStart.value)) }),
)
const views = [
  { value: 'month', label: t('calendar.monthView') },
  { value: 'week', label: t('calendar.weekView') },
]

useAdd({
  goal: () => newGoal({ period: 'day', date: selected.value }),
  event: () => newEvent({ date: selected.value }),
})

// Until a day is picked she explains the page, then she sums up the picked day.
const picked = ref(false)
watch(selected, () => (picked.value = true))
const say = computed(() => {
  if (!picked.value) return t('buddy.calendar')
  const n = dayEvents.value.length + occurrences.value.filter((o) => o.goal.period === 'day' && o.start === selected.value).length
  return n ? t(n === 1 ? 'buddy.calendarOne' : 'buddy.calendarBusy', { n }) : t('buddy.calendarFree')
})
</script>

<template>
  <ScenePage wide :title="title" :say="say">
    <template #title><span class="chip num">{{ chip }}</span></template>

    <div class="tools">
      <SegmentedControl v-model="view" class="views" :options="views" :label="$t('calendar.view')" />
      <button type="button" class="btn btn-ghost" :disabled="isCurrent && selected === todayISO" @click="goToday">{{ $t('calendar.today') }}</button>
      <DateArrows @go="go" />
    </div>

    <!-- Goals longer than a day that belong to this page. -->
    <div v-if="strip.length" class="strip">
      <button
        v-for="occ in strip"
        :key="occ.key"
        type="button"
        class="strip-item"
        @pointerdown="touchUI && press.down($event, occ)"
        @pointermove="press.move"
        @pointerup="press.up"
        @pointercancel="press.up"
        @contextmenu="touchUI && $event.preventDefault()"
        @click="onBadge($event, occ)"
      >
        <GoalBadge :title="occ.goal.title" v-bind="badgeFor(occ.goal)" :done="occ.done" />
      </button>
    </div>

    <div v-if="view === 'month'" class="month">
      <CalendarMonth
        :month="month"
        :selected="selected"
        :occurrences="occurrences"
        :events="events"
        @select="selected = $event"
        @swipe="go"
        @open-week="openWeek"
      />

      <section class="day" :aria-label="periodLabel('day', selected)">
        <h2 class="day-title">{{ periodLabel('day', selected) }}</h2>
        <HoldHint v-if="groups.length" />
        <p v-if="!groups.length && !dayEvents.length" class="empty-state">{{ $t('goal.emptyDay') }}</p>

        <div v-if="dayEvents.length" class="section">
          <h3 class="section-title">{{ $t('events.title') }}</h3>
          <AnimatedList :key="selected">
            <EventItem v-for="occ in dayEvents" :key="occ.key" :occurrence="occ" compact />
          </AnimatedList>
        </div>

        <div v-for="group in groups" :key="group.period" class="section">
          <h3 class="section-title">
            {{ $t(`periods.${group.period}`) }}<span class="count num">{{ group.items.filter((o) => o.done).length }}/{{ group.items.length }}</span>
          </h3>
          <AnimatedList :key="selected">
            <GoalItem v-for="occ in group.items" :key="occ.key" :occurrence="occ" />
          </AnimatedList>
        </div>
      </section>
    </div>

    <CalendarWeek
      v-else
      :start="weekStart"
      :selected="selected"
      :occurrences="occurrences"
      :events="events"
      @select="selected = $event"
      @swipe="go"
    />
  </ScenePage>
</template>

<style scoped>
.tools {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tools .btn {
  padding: 0 14px;
}

.views {
  flex: 1;
  max-width: 240px;
  margin-right: auto;
}

/* One swipeable line on phones, wrapping on wide screens. */
.strip {
  display: flex;
  gap: 8px;
  margin: -8px -16px;
  padding: 0 16px;
  overflow-x: auto;
  scrollbar-width: none;
}

.strip-item {
  flex-shrink: 0;
  max-width: 280px;
  padding: 0;
  border: 0;
  border-radius: 18px;
  background: none;
}

.month,
.day {
  display: grid;
  gap: 22px;
  align-content: start;
  min-width: 0;
}

.day-title {
  margin: 0;
  font-size: 1.4rem;
  font-weight: 800;
  letter-spacing: -0.015em;
}

.day-title::first-letter {
  text-transform: uppercase;
}

@media (min-width: 860px) {
  .strip {
    flex-wrap: wrap;
    margin: 0;
    padding: 0;
  }
}

@media (min-width: 1100px) {
  .month {
    grid-template-columns: minmax(0, 1fr) 340px;
    gap: 32px;
  }
}
</style>
