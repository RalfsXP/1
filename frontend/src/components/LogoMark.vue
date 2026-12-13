<script setup>
// The logo (v2.2): one plain white "m", nothing else. In the app it sits straight on the photo; the icons put it on a
// blurred piece of that photo (scripts/build-logo.mjs — same path, keep in sync).
// `animated` bounces it gently (loading screen).
defineProps({ animated: { type: Boolean, default: false } })
</script>

<template>
  <svg class="mark" :class="{ animated }" viewBox="6 9 40 34" aria-hidden="true">
    <path d="M10 39V21a8 8 0 0 1 16 0V39M26 21a8 8 0 0 1 16 0V39" />
  </svg>
</template>

<style scoped>
.mark {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}

path {
  fill: none;
  stroke: #ffffff;
  stroke-width: 7;
  stroke-linecap: round;
}

.animated {
  animation: bob 1.2s var(--ease) infinite;
}

@keyframes bob {
  0%,
  100% {
    transform: none;
  }
  40% {
    transform: translateY(-10px) scale(1.04);
  }
}
</style>
