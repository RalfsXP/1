<script setup>
import { computed, ref } from 'vue'

/*
 * One-series column chart (v2.1 Stats), drawn like the Overview's 7-day bars: rounded pill bars on no axis in one
 * pastel (full strength: a wash is too faint on white at 24 thin bars), one highlighted bar in ink. Hover / focus /
 * tap a bar for its value (`tip`). Bars grow in (transform only).
 * items: [{ key, label (may be ''), value, tip }]
 */
const props = defineProps({
  items: { type: Array, required: true },
  highlight: { type: [String, Number], default: null },
  tint: { type: String, default: 'lav' },
  height: { type: Number, default: 120 },
})

const max = computed(() => Math.max(1, ...props.items.map((i) => i.value)))
const hovered = ref(null)
</script>

<template>
  <div
    class="cols"
    :style="{ '--n': items.length, '--h': `${height}px`, '--tint': `var(--${tint})` }"
    @mouseleave="hovered = null"
  >
    <button
      v-for="(d, i) in items"
      :key="d.key"
      type="button"
      class="col"
      :class="{ hi: d.key === highlight, empty: !d.value }"
      :aria-label="`${d.tip}`"
      @mouseenter="hovered = i"
      @focus="hovered = i"
      @blur="hovered = null"
      @click="hovered = hovered === i ? null : i"
    >
      <Transition name="tip">
        <span v-if="hovered === i" class="tip" :class="{ start: i < 2, end: i > items.length - 3 }" aria-hidden="true">{{ d.tip }}</span>
      </Transition>
      <span class="track">
        <span
          class="bar"
          :style="{ height: d.value ? `${Math.max(6, (d.value / max) * 100)}%` : '4px', animationDelay: `${0.1 + i * (0.5 / items.length)}s` }"
        />
      </span>
      <span class="label" aria-hidden="true">{{ d.label }}</span>
    </button>
  </div>
</template>

<style scoped>
.cols {
  display: grid;
  grid-template-columns: repeat(var(--n), minmax(0, 1fr));
  gap: 3px;
  height: calc(var(--h) + 24px);
}

.col {
  position: relative;
  display: grid;
  grid-template-rows: 1fr 16px;
  gap: 8px;
  min-width: 0;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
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
  display: block;
  width: min(26px, 78%);
  min-width: 4px;
  border-radius: var(--r-ctl);
  background: var(--tint);
  transform-origin: bottom;
  transition: background-color 0.2s;
  animation: grow 0.7s var(--spring) backwards;
}

.empty .bar {
  background: var(--surface-2);
}

@keyframes grow {
  from {
    transform: scaleY(0);
  }
}

@media (hover: hover) {
  .col:hover .bar,
  .col:focus-visible .bar {
    background: color-mix(in srgb, var(--tint) 72%, var(--fg));
  }
}

.col.hi .bar {
  background: #ffffff;
}

.label {
  overflow: visible;
  font-size: 0.72rem;
  font-weight: 600;
  line-height: 16px;
  text-align: center;
  white-space: nowrap;
}

.col.hi .label {
  color: var(--fg);
  font-weight: 800;
}

.tip {
  position: absolute;
  bottom: calc(100% - 4px);
  left: 50%;
  z-index: 2;
  padding: 5px 9px;
  border-radius: 10px;
  background: var(--accent);
  color: var(--on-accent);
  font-size: 0.72rem;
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

.tip-enter-active,
.tip-leave-active {
  transition: opacity 0.15s ease;
}

.tip-enter-from,
.tip-leave-to {
  opacity: 0;
}
</style>
