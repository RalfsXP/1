<script setup>
import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/vue/24/outline'

// ‹ › for paging days, weeks, months and years. Emits go(-1) / go(1).
defineEmits(['go'])
</script>

<template>
  <div class="arrows">
    <button type="button" class="icon-btn" :aria-label="$t('calendar.prev')" @click="$emit('go', -1)"><ChevronLeftIcon aria-hidden="true" /></button>
    <button type="button" class="icon-btn" :aria-label="$t('calendar.next')" @click="$emit('go', 1)"><ChevronRightIcon aria-hidden="true" /></button>
  </div>
</template>

<style scoped>
.arrows {
  display: flex;
  gap: 6px;
}
</style>
