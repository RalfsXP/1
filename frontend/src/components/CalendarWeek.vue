<script setup>
import { computed } from 'vue'
import CalendarEntry from '@/components/CalendarEntry.vue'
import { editEvent, editGoal } from '@/lib/editor'
import { compareOccurrences as compareEvents, eventBadge } from '@/lib/events'
import { badgeFor, compareOccurrences, toggleDone } from '@/lib/goals'
import { t } from '@/lib/i18n'
import { touchUI } from '@/lib/input'
import { useSwipe } from '@/lib/motion'
import { usePress } from '@/lib/press'
import { addDays, parseISO, periodLabel, toISO, weekdayName } from '@/lib/periods'
import { todayISO } from '@/lib/timeLeft'

/**
 * Week board: seven columns on wide screens, a list of days on phones. Each day has its events by time, then its daily
 * goals. Goals: desktop — the ring ticks, the title edits; touch — tap ticks, hold edits (like goal rows).
 */
const props = defineProps({
  start: { type: String, required: true }, // Monday, YYYY-MM-DD
  selected: { type: String, required: true },
  occurrences: { type: Array, required: true },
  events: { type: Array, default: () => [] },
})
const emit = defineEmits(['swipe', 'select'])

const press = usePress({ onTap: toggleDone, onHold: editGoal })
const onGoal = (e, occ) => (touchUI.value ? press.click(e, occ) : editGoal(occ))

const days = computed(() =>
  Array.from({ length: 7 }, (_, i) => {
    const iso = toISO(addDays(parseISO(props.start), i))
    const goals = props.occurrences.filter((o) => o.goal.period === 'day' && o.start === iso).sort(compareOccurrences)
    const events = props.events
      .filter((o) => o.date === iso)
      .sort(compareEvents)
    return {
      iso,
      dow: weekdayName(iso, true),
      num: parseISO(iso).getDate(),
      today: iso === todayISO.value,
      past: iso < todayISO.value,
      goals,
      events,
      done: goals.filter((o) => o.done).length,
    }
  }),
)

const dayLabel = (day) => periodLabel('day', day.iso)
const habitLabel = (day) => t('calendar.dailyDone', { done: day.done, total: day.goals.length })

/* Swipe left/right to change week: the board follows the finger, then pages (or springs back). */
const swipe = useSwipe((n) => emit('swipe', n))
</script>

<template>
  <div
    class="week"
    :class="{ dragging: swipe.dragging.value }"
    :style="{ transform: `translateX(${swipe.dx.value}px)` }"
    @touchstart.passive="swipe.down"
    @touchmove.passive="swipe.move"
    @touchend="swipe.up"
    @touchcancel="swipe.up"
  >
    <section v-for="day in days" :key="day.iso" class="day" :class="{ today: day.today, selected: day.iso === selected }" :aria-label="dayLabel(day)">
      <button type="button" class="head" :aria-pressed="day.iso === selected" :aria-label="dayLabel(day)" @click="emit('select', day.iso)">
        <span class="date num">{{ day.num }}</span>
        <span class="dow">{{ day.dow }}</span>
        <span v-if="day.goals.length" class="score num" :class="{ full: day.done === day.goals.length }" :aria-label="habitLabel(day)">
          {{ day.done }}/{{ day.goals.length }}
        </span>
      </button>

      <ul>
        <li v-for="occ in day.events" :key="occ.key">
          <button type="button" class="line" @click="editEvent(occ)">
            <CalendarEntry event :title="occ.event.title" :time="occ.event.time ?? ''" :color="eventBadge(occ.event).color" />
          </button>
        </li>
        <li v-for="occ in day.goals" :key="occ.key" class="goal" :class="{ pressing: press.pressing.value === occ }">
          <button
            type="button"
            class="tick"
            :aria-pressed="occ.done"
            :aria-label="$t('goal.toggle', { title: occ.goal.title })"
            @click="toggleDone(occ)"
          />
          <button
            type="button"
            class="line"
            @pointerdown="touchUI && press.down($event, occ)"
            @pointermove="press.move"
            @pointerup="press.up"
            @pointercancel="press.up"
            @contextmenu="touchUI && $event.preventDefault()"
            @click="onGoal($event, occ)"
          >
            <CalendarEntry :title="occ.goal.title" :color="badgeFor(occ.goal).color" :done="occ.done" />
          </button>
        </li>
        <li v-if="!day.events.length && !day.goals.length" class="free">{{ $t('calendar.free') }}</li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.week {
  display: grid;
  gap: 10px;
  touch-action: pan-y;
}

.week:not(.dragging) {
  transition: transform 0.35s var(--ease);
}

.day {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr);
  min-width: 0;
  border-radius: 24px;
  background: var(--soft);
  animation: rise 0.45s var(--ease) backwards;
}

.day:nth-child(2) { animation-delay: 0.04s; }
.day:nth-child(3) { animation-delay: 0.08s; }
.day:nth-child(4) { animation-delay: 0.12s; }
.day:nth-child(5) { animation-delay: 0.16s; }
.day:nth-child(6) { animation-delay: 0.2s; }
.day:nth-child(7) { animation-delay: 0.24s; }

.today {
  background: var(--accent-soft);
}

.head {
  display: grid;
  align-content: start;
  justify-items: center;
  gap: 1px;
  padding: 11px 0;
  border: 0;
  border-radius: 24px;
  background: none;
  color: var(--muted);
  font: inherit;
  font-size: 0.84rem;
  font-weight: 700;
}

.date {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  color: var(--fg);
  font-size: 1.12rem;
  font-weight: 800;
}

.today .date {
  background: var(--accent);
  color: var(--on-accent);
}

.selected:not(.today) .date {
  background: var(--soft-2);
}

.score.full {
  color: var(--accent-text);
}

ul {
  display: grid;
  gap: 4px;
  align-content: center;
  min-width: 0;
  margin: 0;
  padding: 10px 12px 10px 2px;
  list-style: none;
}

li {
  position: relative;
  min-width: 0;
}

.line {
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  border-radius: 17px;
  background: none;
  font: inherit;
}

.line :deep(.entry) {
  height: 34px;
  border-radius: 17px;
  font-size: 0.94rem;
}

.line :deep(.event) {
  padding: 0 14px;
}

.goal.pressing {
  transform: scale(0.97);
}

.goal {
  transition: transform 0.3s var(--spring);
}

/* Press area over the box; on touch the whole line ticks, so it's only for the keyboard and screen readers there. */
.tick {
  position: absolute;
  inset: 0 auto 0 0;
  z-index: 1;
  width: 26px;
  padding: 0;
  border: 0;
  border-radius: 10px;
  background: none;
}

.free {
  padding-left: 5px;
  color: var(--muted);
  font-size: 0.92rem;
  font-weight: 600;
}

@media (hover: none) {
  .tick {
    pointer-events: none;
  }
}

@media (hover: hover) {
  .line:hover {
    background: var(--soft-2);
  }
}

@media (min-width: 860px) {
  .week {
    grid-template-columns: repeat(7, minmax(0, 1fr));
    min-height: 480px;
  }

  .day {
    grid-template-rows: auto 1fr;
    grid-template-columns: minmax(0, 1fr);
  }

  ul {
    align-content: start;
    padding: 0 7px 12px;
  }

  .line :deep(.entry) {
    height: 28px;
    font-size: 0.83rem;
  }

  .line :deep(.event) {
    padding: 0 10px;
  }

  .free {
    display: none;
  }
}
</style>
