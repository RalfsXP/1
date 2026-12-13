<script setup>
import { computed } from 'vue'

// A bar: how much of a set of goals is done. `plain` leaves out the "3/5" beside it.
const props = defineProps({
  done: { type: Number, required: true },
  total: { type: Number, required: true },
  plain: { type: Boolean, default: false },
})

const percent = computed(() => (props.total ? (props.done / props.total) * 100 : 0))
</script>

<template>
  <div class="meter" role="progressbar" :aria-valuenow="done" aria-valuemin="0" :aria-valuemax="total" :aria-label="$t('goal.progress')">
    <span class="track"><span class="fill" :style="{ transform: `translateX(${percent - 100}%)` }" /></span>
    <span v-if="!plain" class="count num">{{ done }}/{{ total }}</span>
  </div>
</template>

<style scoped>
.meter {
  display: flex;
  align-items: center;
  gap: 12px;
}

.track {
  flex: 1;
  height: 14px;
  overflow: hidden;
  border-radius: 7px;
  background: var(--soft-2);
}

.fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--accent);
  transition: transform 0.6s var(--ease);
}

.count {
  font-size: 0.95rem;
  font-weight: 700;
}
</style>
