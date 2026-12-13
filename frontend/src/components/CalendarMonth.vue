<script setup>
import { computed } from 'vue'
import CalendarEntry from '@/components/CalendarEntry.vue'
import { eventBadge } from '@/lib/events'
import { badgeFor } from '@/lib/goals'
import { t } from '@/lib/i18n'
import { useSwipe } from '@/lib/motion'
import { todayISO } from '@/lib/timeLeft'
import { addDays, isoWeek, periodEnd, periodLabel, periodStart, toISO } from '@/lib/periods'

/**
 * Month grid (Monday first) with week numbers. Days list their events and daily goals on wide screens and show
 * coloured dots on phones; custom periods run as bands through their days. Swipe sideways to change month.
 */
const props = defineProps({
  month: { type: String, required: true }, // first day, YYYY-MM-DD
  selected: { type: String, required: true },
  occurrences: { type: Array, required: true },
  // Event occurrences ({ key, date, event }) in the visible weeks.
  events: { type: Array, default: () => [] },
})
const emit = defineEmits(['swipe', 'select', 'open-week'])
const MAX_LINES = 3 // events + goals listed per day
const byStart = (period) => {
  const map = {}
  for (const occ of props.occurrences) if (occ.goal.period === period) (map[occ.start] ??= []).push(occ)
  return map
}

const customs = computed(() => props.occurrences.filter((o) => o.goal.period === 'custom'))

const weeks = computed(() => {
  const daily = byStart('day')
  const weekly = byStart('week')
  const monthIndex = Number(props.month.slice(5, 7)) - 1
  const last = periodEnd('week', periodEnd('month', props.month))
  const rows = []
  for (let monday = periodStart('week', props.month); monday <= last; monday = addDays(monday, 7)) {
    const mondayISO = toISO(monday)
    rows.push({
      monday: mondayISO,
      number: isoWeek(monday),
      weekly: weekly[mondayISO] ?? [],
      days: Array.from({ length: 7 }, (_, i) => {
        const date = addDays(monday, i)
        const iso = toISO(date)
        const items = daily[iso] ?? []
        return {
          iso,
          day: date.getDate(),
          inMonth: date.getMonth() === monthIndex,
          items,
          events: props.events.filter((o) => o.date === iso),
          spans: customs.value.filter((o) => o.start <= iso && o.end >= iso),
        }
      }),
    })
  }
  return rows
})

const dayLabel = (day) =>
  [
    periodLabel('day', day.iso),
    ...day.events.map((o) => o.event.title),
    day.items.length ? t('calendar.goalCount', { n: day.items.length }) : null,
  ]
    .filter(Boolean)
    .join(' · ')

/* Swipe left/right to change month: the grid follows the finger, then pages (or springs back). */
const swipe = useSwipe((n) => emit('swipe', n))
</script>

<template>
  <section class="board" @touchstart.passive="swipe.down" @touchmove.passive="swipe.move" @touchend="swipe.up" @touchcancel="swipe.up">
    <div class="row head" aria-hidden="true">
      <span class="wk">{{ $t('calendar.weekShort') }}</span>
      <span v-for="name in $t('common.weekdaysShort')" :key="name" class="dow">{{ name }}</span>
    </div>

    <div class="drag" :class="{ dragging: swipe.dragging.value }" :style="{ transform: `translateX(${swipe.dx.value}px)` }">
      <div v-for="week in weeks" :key="week.monday" class="row">
        <button type="button" class="wk" :aria-label="$t('calendar.week', { n: week.number })" @click="emit('open-week', week.monday)">
          <span class="num">{{ week.number }}</span>
          <i v-for="occ in week.weekly.slice(0, 3)" :key="occ.key" :class="{ done: occ.done }" :style="{ '--c': badgeFor(occ.goal).color }" />
        </button>

        <button
          v-for="day in week.days"
          :key="day.iso"
          type="button"
          class="cell"
          :class="{ out: !day.inMonth, today: day.iso === todayISO, selected: day.iso === selected }"
          :aria-pressed="day.iso === selected"
          :aria-label="dayLabel(day)"
          @click="emit('select', day.iso)"
        >
          <span class="date num">{{ day.day }}</span>

          <!-- Wide screens: lines. -->
          <span class="lines">
            <CalendarEntry
              v-for="occ in day.events.slice(0, MAX_LINES)"
              :key="occ.key"
              event
              :title="occ.event.title"
              :color="eventBadge(occ.event).color"
            />
            <CalendarEntry
              v-for="occ in day.items.slice(0, Math.max(0, MAX_LINES - day.events.length))"
              :key="occ.key"
              :title="occ.goal.title"
              :color="badgeFor(occ.goal).color"
              :done="occ.done"
            />
            <span v-if="day.items.length + day.events.length > MAX_LINES" class="more num">+{{ day.items.length + day.events.length - MAX_LINES }}</span>
          </span>

          <!-- Phones: events as bars, goals as dots (hollow once done). -->
          <span class="dots" aria-hidden="true">
            <i v-for="occ in day.events.slice(0, 2)" :key="occ.key" class="bar" :style="{ '--c': eventBadge(occ.event).color }" />
            <i
              v-for="occ in day.items.slice(0, 4 - Math.min(2, day.events.length))"
              :key="occ.key"
              :class="{ done: occ.done }"
              :style="{ '--c': badgeFor(occ.goal).color }"
            />
          </span>

          <span v-if="day.spans.length" class="spans" aria-hidden="true">
            <i
              v-for="occ in day.spans.slice(0, 2)"
              :key="occ.key"
              :class="{ first: occ.start === day.iso, last: occ.end === day.iso }"
              :style="{ '--c': badgeFor(occ.goal).color }"
            />
          </span>
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.board {
  padding: 10px 8px 12px 2px;
  overflow: hidden;
  border-radius: 28px;
  background: var(--soft);
  touch-action: pan-y;
}

.drag:not(.dragging) {
  transition: transform 0.35s var(--ease);
}

.row {
  display: grid;
  grid-template-columns: 28px repeat(7, minmax(0, 1fr));
}

.head {
  color: var(--muted);
  font-size: 0.82rem;
  font-weight: 700;
  line-height: 30px;
  text-align: center;
}

.wk {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 13px 0 0;
  border: 0;
  background: none;
  color: var(--muted);
  font-size: 0.74rem;
  font-weight: 600;
}

.head .wk {
  display: block;
  padding: 0;
}

/* Weekly goals: marks under the week number. */
.wk i {
  width: 12px;
  height: 5px;
  border-radius: 3px;
  background: var(--c);
}

.cell {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-width: 0;
  height: 60px;
  padding: 3px 1px;
  border: 0;
  border-radius: 18px;
  background: none;
  font: inherit;
}

.date {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  font-size: 1rem;
  font-weight: 700;
  transition: transform 0.3s var(--spring), background-color 0.15s;
}

.out .date {
  color: var(--muted);
  font-weight: 500;
  opacity: 0.75;
}

.today .date {
  box-shadow: inset 0 0 0 2.5px var(--accent);
}

.selected .date {
  background: var(--accent);
  color: var(--on-accent);
  opacity: 1;
  transform: scale(1.06);
}

.lines {
  display: none;
}

.dots {
  display: flex;
  align-items: center;
  gap: 3px;
  height: 7px;
}

.dots i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--c);
}

.dots i.bar {
  width: 13px;
  border-radius: 3px;
}

i.done {
  opacity: 0.35;
}

/* Custom periods: a band along the bottom of every day they cover. */
.spans {
  position: absolute;
  right: 0;
  bottom: 1px;
  left: 0;
  display: grid;
  gap: 2px;
}

.spans i {
  height: 4px;
  background: var(--c);
}

.spans .first {
  margin-left: 6px;
  border-radius: 2px 0 0 2px;
}

.spans .last {
  margin-right: 6px;
  border-radius: 0 2px 2px 0;
}

.cell:focus-visible,
.wk:focus-visible {
  outline-offset: -3px;
}

@media (min-width: 860px) {
  .board {
    padding: 14px 14px 14px 6px;
  }

  .row {
    grid-template-columns: 38px repeat(7, minmax(0, 1fr));
    gap: 6px;
  }

  .drag .row + .row {
    margin-top: 6px;
  }

  .cell {
    align-items: stretch;
    height: auto;
    min-height: 122px;
    padding: 5px 5px 14px;
    background: var(--sheet);
  }

  .cell.out {
    background: none;
  }

  .date {
    width: 32px;
    height: 32px;
    font-size: 0.93rem;
  }

  .selected .date {
    transform: none;
  }

  .lines {
    display: grid;
    gap: 3px;
    min-width: 0;
  }

  .more {
    padding-left: 8px;
    color: var(--muted);
    font-size: 0.8rem;
    font-weight: 600;
    text-align: left;
  }

  .dots {
    display: none;
  }

  .out .lines {
    opacity: 0.55;
  }

  .cell.selected {
    box-shadow: inset 0 0 0 2px var(--accent);
  }

  .spans {
    bottom: 5px;
  }

  .cell:not(.selected):hover {
    background: var(--soft-2);
  }
}
</style>
