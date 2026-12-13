<script setup>
import { computed } from 'vue'

// One choice out of a few, side by side; the green pill slides to it. options: [{ value, label, aria? }].
const props = defineProps({
  options: { type: Array, required: true },
  label: { type: String, required: true }, // for screen readers
})
const value = defineModel({ required: true })
const index = computed(() => props.options.findIndex((o) => o.value === value.value))
</script>

<template>
  <div class="segmented" role="group" :aria-label="label" :style="{ '--n': options.length, '--i': Math.max(0, index) }">
    <span v-if="index >= 0" class="thumb" aria-hidden="true" />
    <button
      v-for="o in options"
      :key="String(o.value)"
      type="button"
      :aria-pressed="value === o.value"
      :aria-label="o.aria"
      @click="value = o.value"
    >
      <slot name="icon" :option="o" />{{ o.label }}
    </button>
  </div>
</template>

<style scoped>
.segmented {
  position: relative;
  display: grid;
  grid-template-columns: repeat(var(--n), minmax(0, 1fr));
  padding: 5px;
  border-radius: 22px;
  background: var(--soft-2);
}

.thumb {
  position: absolute;
  top: 5px;
  bottom: 5px;
  left: 5px;
  width: calc((100% - 10px) / var(--n));
  border-radius: 17px;
  background: var(--accent);
  transform: translateX(calc(var(--i) * 100%));
  transition: transform 0.35s var(--ease);
}

button {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-width: 0;
  min-height: 42px;
  padding: 0 6px;
  border: 0;
  border-radius: 17px;
  background: none;
  color: var(--accent-text);
  font-size: 0.92rem;
  font-weight: 700;
  white-space: nowrap;
  transition: color 0.2s;
}

button[aria-pressed='true'] {
  color: var(--on-accent);
}

/* A priority flag keeps its colour; on the green pill it sits on white. */
button[aria-pressed='true'] :deep(.flag) {
  padding: 2px;
  border-radius: 50%;
  background: var(--sheet);
}
</style>
