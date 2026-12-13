<script setup>
import { computed } from 'vue'
import { CheckIcon, PlusIcon } from '@heroicons/vue/20/solid'
import { SWATCHES } from '@/lib/goals'
import { GOAL_ICONS, ICON_NAMES } from '@/lib/icons'

// Colour (presets + any custom hex) and icon for a badge.
const color = defineModel('color', { type: String, required: true })
const icon = defineModel('icon', { type: String, required: true })
const isCustom = computed(() => !SWATCHES.includes(color.value.toLowerCase()))
</script>

<template>
  <div class="picker">
    <div class="swatches" role="group" :aria-label="$t('goal.color')">
      <button
        v-for="(swatch, i) in SWATCHES"
        :key="swatch"
        type="button"
        class="swatch"
        :style="{ '--c': swatch }"
        :aria-label="$t('colors')[i]"
        :title="$t('colors')[i]"
        :aria-pressed="color.toLowerCase() === swatch"
        @click="color = swatch"
      >
        <CheckIcon v-if="color.toLowerCase() === swatch" aria-hidden="true" />
      </button>
      <label class="swatch custom" :class="{ on: isCustom }" :style="isCustom ? { '--c': color } : null" :title="$t('goal.customColor')">
        <PlusIcon v-if="!isCustom" aria-hidden="true" />
        <input v-model="color" type="color" :aria-label="$t('goal.customColor')" />
      </label>
    </div>

    <div class="icons" role="group" :aria-label="$t('goal.icon')">
      <button
        v-for="name in ICON_NAMES"
        :key="name"
        type="button"
        class="icon-choice"
        :class="{ tinted: icon === name }"
        :style="{ '--c': color }"
        :aria-label="$t(`icons.${name}`)"
        :aria-pressed="icon === name"
        @click="icon = name"
      >
        <component :is="GOAL_ICONS[name]" aria-hidden="true" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.picker {
  display: grid;
  gap: 18px;
  padding: 16px;
  border-radius: 24px;
  background: var(--soft);
}

.swatches {
  display: grid;
  grid-template-columns: repeat(9, minmax(0, 36px));
  justify-content: space-between;
  gap: 6px;
}

.swatch {
  position: relative;
  display: grid;
  place-items: center;
  aspect-ratio: 1;
  padding: 0;
  overflow: hidden;
  border: 0;
  border-radius: 50%;
  background: var(--c);
  color: #ffffff;
  cursor: pointer;
  transition: transform 0.3s var(--spring);
}

.swatch[aria-pressed='true'],
.custom.on {
  transform: scale(1.15);
}

.swatch svg {
  width: 20px;
  height: 20px;
}

.custom:not(.on) {
  border: 2px dashed var(--line-strong);
  background: none;
  color: var(--muted);
}

.custom input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}

.icons {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(42px, 1fr));
  gap: 6px;
  justify-items: center;
}

.icon-choice {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: none;
  color: var(--muted);
  transition: transform 0.3s var(--spring);
}

.icon-choice.tinted {
  background: var(--c);
  color: #ffffff;
  transform: scale(1.06);
}

.icon-choice svg {
  width: 21px;
  height: 21px;
}

@media (hover: hover) {
  .icon-choice:not(.tinted):hover {
    background: var(--soft-2);
    color: var(--fg);
  }
}
</style>
