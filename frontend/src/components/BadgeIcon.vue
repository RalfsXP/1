<script setup>
import { GOAL_ICONS } from '@/lib/icons'

// The badge of a goal or event: its icon on a soft tile of its colour.
defineProps({
  color: { type: String, required: true },
  icon: { type: String, required: true },
})
</script>

<template>
  <span class="badge-icon tinted" :style="{ '--c': color }" aria-hidden="true">
    <component :is="GOAL_ICONS[icon] ?? GOAL_ICONS.flag" />
  </span>
</template>

<style scoped>
.badge-icon {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
}

svg {
  width: 20px;
  height: 20px;
}
</style>
