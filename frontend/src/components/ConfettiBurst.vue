<script setup>
import { onBeforeUnmount, ref, watch } from 'vue'
import { reducedMotion } from '@/lib/motion'

// Paper falling over the whole screen, once every time `burst` goes up.
const props = defineProps({ burst: { type: Number, required: true } })

const COLORS = ['#e0873e', '#d9b02f', '#7fa548', '#5b9f96', '#e58a9a', '#ffffff']
const pieces = ref([])
let timer = null

watch(
  () => props.burst,
  () => {
    if (reducedMotion()) return
    pieces.value = Array.from({ length: 44 }, (_, i) => ({
      key: `${props.burst}:${i}`,
      style: {
        left: `${Math.random() * 100}%`,
        background: COLORS[i % COLORS.length],
        borderRadius: i % 3 ? '3px' : '50%',
        animationDelay: `${Math.random() * 0.5}s`,
        animationDuration: `${1.7 + Math.random() * 1.2}s`,
        '--x': `${(Math.random() - 0.5) * 160}px`,
        '--turn': `${400 + Math.random() * 700}deg`,
      },
    }))
    clearTimeout(timer)
    timer = setTimeout(() => (pieces.value = []), 3600)
  },
)
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <Teleport to="body">
    <div v-if="pieces.length" class="confetti" aria-hidden="true">
      <i v-for="p in pieces" :key="p.key" :style="p.style" />
    </div>
  </Teleport>
</template>

<style scoped>
.confetti {
  position: fixed;
  top: 0;
  right: 0;
  left: 0;
  z-index: 90;
  height: var(--app-h);
  overflow: hidden;
  pointer-events: none;
}

i {
  position: absolute;
  top: -16px;
  width: 10px;
  height: 14px;
  animation: fall linear both;
}

@keyframes fall {
  to {
    opacity: 0.6;
    transform: translate(var(--x), calc(var(--app-h) + 40px)) rotate(var(--turn)) rotateX(720deg);
  }
}
</style>
