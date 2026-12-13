<script setup>
import { computed, ref } from 'vue'

/*
 * One-series column chart (home page), in one colour with one highlighted column.
 * Hover / focus / tap a column for its value (`tip`). items: [{ key, label (may be ''), value, tip }]
 */
const props = defineProps({
  items: { type: Array, required: true },
  highlight: { type: [String, Number], default: null },
  height: { type: Number, default: 112 },
})

const max = computed(() => Math.max(1, ...props.items.map((i) => i.value)))
const hovered = ref(null)
</script>

<template>
  <div class="cols" :style="{ '--n': items.length, '--h': `${height}px` }" @mouseleave="hovered = null">
    <button
      v-for="(d, i) in items"
      :key="d.key"
      type="button"
      class="col"
      :class="{ hi: d.key === highlight }"
      :aria-label="`${d.tip}`"
      @mouseenter="hovered = i"
      @focus="hovered = i"
      @blur="hovered = null"
      @click="hovered = i"
    >
      <span v-if="hovered === i" class="tip" :class="{ start: i < 2, end: i > items.length - 3 }" aria-hidden="true">{{ d.tip }}</span>
      <span class="track"><span class="bar" :class="{ empty: !d.value }" :style="{ height: d.value ? `${Math.max(12, (d.value / max) * 100)}%` : '8px' }" /></span>
      <span class="label num" aria-hidden="true">{{ d.label }}</span>
    </button>
  </div>
</template>

<style scoped>
.cols {
  display: grid;
  grid-template-columns: repeat(var(--n), minmax(0, 1fr));
  gap: 6px;
  height: calc(var(--h) + 28px);
}

.col {
  position: relative;
  display: grid;
  grid-template-rows: 1fr 18px;
  gap: 10px;
  min-width: 0;
  padding: 0;
  border: 0;
  background: none;
  color: var(--muted);
  font: inherit;
  cursor: default;
}

.track {
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.bar {
  width: min(34px, 86%);
  border-radius: 12px;
  background: color-mix(in srgb, var(--accent) 42%, var(--soft));
  transform-origin: 50% 100%;
  transition: height 0.5s var(--ease);
  animation: grow 0.7s var(--spring) backwards;
}

.col:nth-child(2) .bar { animation-delay: 0.05s; }
.col:nth-child(3) .bar { animation-delay: 0.1s; }
.col:nth-child(4) .bar { animation-delay: 0.15s; }
.col:nth-child(5) .bar { animation-delay: 0.2s; }
.col:nth-child(6) .bar { animation-delay: 0.25s; }
.col:nth-child(7) .bar { animation-delay: 0.3s; }

.hi .bar,
.col:focus-visible .bar {
  background: var(--accent);
}

.bar.empty {
  border-radius: 4px;
  background: var(--soft-2);
}

@keyframes grow {
  from {
    transform: scaleY(0);
  }
}

@media (hover: hover) {
  .col:hover .bar:not(.empty) {
    background: var(--accent);
  }
}

.label {
  font-size: 0.82rem;
  font-weight: 600;
  line-height: 18px;
  text-align: center;
  white-space: nowrap;
}

.hi .label {
  color: var(--fg);
  font-weight: 800;
}

.tip {
  position: absolute;
  bottom: calc(100% - 26px);
  left: 50%;
  z-index: 2;
  padding: 6px 12px;
  border-radius: 14px;
  background: var(--fg);
  color: var(--sheet);
  font-size: 0.84rem;
  font-weight: 700;
  white-space: nowrap;
  transform: translateX(-50%);
  pointer-events: none;
}

.tip.start {
  left: 0;
  transform: none;
}

.tip.end {
  right: 0;
  left: auto;
  transform: none;
}
</style>
