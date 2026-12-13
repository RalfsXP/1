<script setup>
// The check on a ticket (the button around it does the work). `fresh` = just ticked: it pops and the mark draws itself.
defineProps({
  on: { type: Boolean, default: false },
  fresh: { type: Boolean, default: false },
})
</script>

<template>
  <span class="tick-box" :class="{ on, fresh }" aria-hidden="true">
    <svg v-if="on" viewBox="0 0 24 24"><path d="m6 12.5 4 4 8-9" pathLength="1" /></svg>
  </span>
</template>

<style scoped>
.tick-box {
  display: grid;
  place-items: center;
  width: 27px;
  height: 27px;
  border: 2px solid rgb(255 255 255 / 0.85);
  border-radius: 9px;
}

.on {
  border-color: var(--accent);
  background: var(--accent);
  color: var(--on-accent);
}

svg {
  width: 20px;
  height: 20px;
  fill: none;
  stroke: currentColor;
  stroke-width: 3.4;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.fresh {
  animation: tick 0.45s var(--spring);
}

.fresh path {
  stroke-dasharray: 1;
  animation: draw 0.3s 0.12s ease-out backwards;
}

@keyframes draw {
  from {
    stroke-dashoffset: 1;
  }
}
</style>
