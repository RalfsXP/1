<script setup>
import { CheckIcon } from '@heroicons/vue/20/solid'
import { GOAL_ICONS } from '@/lib/icons'

// A goal or event as a label: icon + title in its colour (calendar, forms, settings).
defineProps({
  title: { type: String, required: true },
  color: { type: String, required: true },
  icon: { type: String, required: true },
  done: { type: Boolean, default: false },
})
</script>

<template>
  <span class="badge tinted" :class="{ done }" :style="{ '--c': color }">
    <component :is="done ? CheckIcon : (GOAL_ICONS[icon] ?? GOAL_ICONS.flag)" aria-hidden="true" />
    <span class="clip">{{ title }}</span>
  </span>
</template>

<style scoped>
.badge {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  max-width: 100%;
  height: 36px;
  padding: 0 15px 0 11px;
  border-radius: 18px;
  font-size: 0.9rem;
  font-weight: 700;
}

svg {
  flex-shrink: 0;
  width: 18px;
  height: 18px;
}

.done .clip {
  text-decoration: line-through;
}
</style>
