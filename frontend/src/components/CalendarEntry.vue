<script setup>
import { CheckIcon } from '@heroicons/vue/20/solid'

/*
 * One line in the calendar boards. Events (`event`) are blocks in their colour; goals are a small ring + title that
 * fills with a check when done, so the two never look alike. The button or cell around it does the work.
 */
defineProps({
  title: { type: String, required: true },
  color: { type: String, required: true },
  time: { type: String, default: '' },
  event: { type: Boolean, default: false },
  done: { type: Boolean, default: false },
})
</script>

<template>
  <span class="entry" :class="[event ? 'tinted event' : 'goal', { done }]" :style="{ '--c': color }" :title="title">
    <span v-if="!event" class="ring"><CheckIcon v-if="done" aria-hidden="true" /></span>
    <span v-if="time" class="time num">{{ time }}</span>
    <span class="text">{{ title }}</span>
  </span>
</template>

<style scoped>
.entry {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-width: 0;
  height: 24px;
  padding: 0 9px;
  border-radius: 12px;
  font-size: 0.8rem;
  font-weight: 600;
  text-align: left;
}

/* Cut, not dotted: in a narrow day every letter counts. */
.text {
  overflow: hidden;
  white-space: nowrap;
}

.event {
  font-weight: 700;
}

.goal {
  padding: 0 5px;
}

.time {
  flex-shrink: 0;
}

.ring {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 15px;
  height: 15px;
  border: 2px solid var(--c);
  border-radius: 5px;
  color: #ffffff;
}

.done .ring {
  background: var(--c);
}

.ring svg {
  width: 12px;
  height: 12px;
}

.done.goal {
  color: var(--muted);
}
</style>
