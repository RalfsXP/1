<script setup>
import { computed } from 'vue'
import { editEvent } from '@/lib/editor'
import { countdown, daysUntil, eventBadge } from '@/lib/events'
import { t } from '@/lib/i18n'
import { GOAL_ICONS } from '@/lib/icons'
import { parseISO, weekdayName } from '@/lib/periods'
import { todayISO } from '@/lib/timeLeft'

// One event occurrence as a light ticket with the date on its stub. Pressing it opens the event's form.
const props = defineProps({
  occurrence: { type: Object, required: true },
  // In the calendar's day panel the date is already the heading: the stub shows the time, and there's no countdown.
  compact: { type: Boolean, default: false },
})

const ev = computed(() => props.occurrence.event)
const badge = computed(() => eventBadge(ev.value))
const date = computed(() => parseISO(props.occurrence.date))
const days = computed(() => daysUntil(props.occurrence.date, todayISO.value))
const when = computed(() =>
  [
    props.compact ? null : `${weekdayName(props.occurrence.date, true)}${ev.value.time ? ` ${ev.value.time}` : ''}`,
    ev.value.repeat ? t(`periods.every.${ev.value.repeat}`) : props.compact ? t('events.once') : null,
  ]
    .filter(Boolean)
    .join(' · '),
)
</script>

<template>
  <li>
    <button type="button" class="ticket event" :class="{ past: days < 0 }" :style="{ '--c': badge.color }" @click="editEvent(occurrence)">
      <span class="icon"><component :is="GOAL_ICONS[badge.icon] ?? GOAL_ICONS.calendar" aria-hidden="true" /></span>
      <span class="body">
        <span class="title">{{ ev.title }}</span>
        <span class="when">{{ when }}</span>
        <span v-if="!compact" class="until" :class="{ soon: days >= 0 && days <= 2 }">{{ countdown(occurrence.date, todayISO) }}</span>
      </span>
      <span class="ticket-stub">
        <span v-if="compact" class="time num">{{ ev.time ?? $t('events.allDay') }}</span>
        <template v-else>
          <strong class="num">{{ date.getDate() }}</strong>
          <span>{{ $t('common.monthsShort')[date.getMonth()] }}</span>
        </template>
      </span>
    </button>
  </li>
</template>

<style scoped>
.event {
  /* Light body, the stub in full colour: an event is a date to look forward to, not a task to tick. */
  background: linear-gradient(to left, var(--ticket) var(--stub), color-mix(in srgb, var(--c) 17%, var(--sheet)) var(--stub));
  color: var(--fg);
  transition: transform 0.3s var(--spring);
}

.event:active {
  transform: scale(0.97);
}

.icon {
  display: grid;
  flex-shrink: 0;
  align-self: center;
  place-items: center;
  width: 42px;
  height: 42px;
  margin: 0 12px 0 14px;
  border-radius: 50%;
  background: var(--sheet);
  color: color-mix(in srgb, var(--c) 72%, var(--fg));
}

.icon svg {
  width: 21px;
  height: 21px;
}

.body {
  display: grid;
  flex: 1;
  gap: 2px;
  align-content: center;
  justify-items: start;
  min-width: 0;
  padding: 12px 10px 12px 0;
}

.title {
  font-size: 1.03rem;
  font-weight: 700;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.when,
.until {
  color: color-mix(in srgb, var(--fg) 78%, transparent);
  font-size: 0.85rem;
  font-weight: 600;
}

.when::first-letter,
.until::first-letter {
  text-transform: uppercase;
}

.until {
  display: inline-block;
}

.until.soon {
  margin-top: 2px;
  padding: 2px 10px;
  border-radius: 999px;
  background: var(--sheet);
  color: var(--fg);
  font-weight: 700;
}

.ticket-stub {
  border-left-color: transparent;
  color: #ffffff;
}

.time {
  font-size: 0.95rem;
  font-weight: 700;
}

.past {
  opacity: 0.7;
}

@media (hover: hover) {
  .event:hover {
    transform: translateY(-2px);
  }
}
</style>
