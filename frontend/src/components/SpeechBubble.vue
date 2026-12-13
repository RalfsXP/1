<script setup>
// What the character says. A new text pops in again. `tail` = the side she is on.
defineProps({
  text: { type: String, required: true },
  tail: { type: String, default: 'right' }, // right | left | down
})
</script>

<template>
  <div class="holder" aria-live="polite">
    <p :key="text" class="bubble" :class="tail">
      {{ text }}
      <svg viewBox="0 0 22 20" aria-hidden="true"><path d="M0 0C5 9 12 16 22 19C9 21 0 17 -4 12Z" /></svg>
    </p>
  </div>
</template>

<style scoped>
.bubble {
  position: relative;
  width: fit-content;
  max-width: 100%;
  margin: 0;
  padding: 11px 16px;
  border-radius: 22px;
  background: var(--bubble);
  box-shadow: 0 6px 20px rgb(20 40 36 / 0.16);
  color: #212a1b;
  font-size: 0.98rem;
  font-weight: 700;
  line-height: 1.28;
  text-wrap: balance;
  overflow-wrap: anywhere;
  transform-origin: 100% 100%;
  animation: pop 0.45s 0.15s var(--spring) backwards;
}

svg {
  position: absolute;
  right: -11px;
  bottom: 4px;
  width: 22px;
  height: 20px;
  overflow: visible;
  fill: var(--bubble);
}

.left {
  transform-origin: 0 100%;
}

.left svg {
  right: auto;
  left: -11px;
  transform: scaleX(-1);
}

.down {
  transform-origin: 60% 100%;
}

.down svg {
  right: 34%;
  bottom: -13px;
}
</style>
