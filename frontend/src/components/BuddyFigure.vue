<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { cheer } from '@/lib/buddy'

/*
 * The character. Poses: `smile` and `wave` (her arm is a layer of its own, so it really waves). She blinks, breathes, and
 * when a goal is ticked off she waves and hops. Width comes from the parent; layers: scripts/build-character.mjs.
 */
const props = defineProps({
  pose: { type: String, default: 'smile' }, // smile | wave
  // Waves hello when she appears, then goes back to `pose`.
  greet: { type: Boolean, default: false },
})

const greeting = ref(props.greet)
let timer = null
onMounted(() => {
  if (props.greet) timer = setTimeout(() => (greeting.value = false), 3400)
})
onBeforeUnmount(() => clearTimeout(timer))

const shown = computed(() => (cheer.value || greeting.value ? 'wave' : props.pose))
</script>

<template>
  <div class="buddy" :class="{ cheering: cheer }" aria-hidden="true">
    <div class="body">
      <div class="pose" :class="{ on: shown === 'smile' }">
        <img src="/character/smile.webp" alt="" width="800" height="780" draggable="false" />
        <svg class="lids" viewBox="0 0 800 780">
          <g transform="translate(331 174) scale(0.25)">
            <path class="skin" d="M150 270C190 205 330 200 420 320C432 360 430 420 426 448C330 440 240 410 180 330ZM645 490C680 400 760 340 860 335C940 350 985 400 998 430C950 460 920 500 840 522C760 520 700 505 645 490Z" />
            <path class="lash" d="M148 275C185 365 290 440 428 450M648 490C740 535 870 535 1000 430" />
          </g>
        </svg>
      </div>
      <div class="pose" :class="{ on: shown === 'wave' }">
        <img src="/character/wave-body.webp" alt="" width="800" height="780" draggable="false" />
        <svg class="lids" viewBox="0 0 800 780">
          <g transform="translate(355 161) scale(0.25)">
            <path class="skin" d="M165 250C200 195 330 190 405 290C418 330 412 400 402 450C320 440 230 400 185 315ZM608 520C650 430 740 385 830 400C900 420 935 470 950 515C900 545 870 575 800 585C730 580 660 550 608 520Z" />
            <path class="lash" d="M160 262C190 350 270 425 404 450M610 520C690 575 800 600 955 512" />
          </g>
        </svg>
        <img class="arm" src="/character/wave-arm.webp" alt="" width="800" height="780" draggable="false" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.buddy {
  aspect-ratio: 800 / 780;
  pointer-events: none;
  animation: pop-up 0.8s var(--spring) backwards;
}

.body {
  position: relative;
  height: 100%;
  transform-origin: 58% 100%;
  animation: breathe 4.2s ease-in-out infinite alternate;
}

.pose {
  position: absolute;
  inset: 0;
  opacity: 0;
  transition: opacity 0.16s linear;
}

.pose.on {
  opacity: 1;
}

.pose img,
.lids {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

/* Elbow: just under the picture's lower edge. */
.arm {
  transform-origin: 19% 100%;
}

.on .arm {
  animation: wave 3.4s ease-in-out infinite;
}

.lids {
  opacity: 0;
  animation: blink 4.8s linear infinite;
}

.skin {
  fill: #e0986f;
}

.lash {
  fill: none;
  stroke: #1c1311;
  stroke-width: 13;
  stroke-linecap: round;
}

.cheering .body {
  animation: breathe 4.2s ease-in-out infinite alternate, hop 0.32s var(--ease) 4 alternate;
}

@keyframes pop-up {
  from {
    transform: translateY(70%);
  }
}

@keyframes breathe {
  from {
    transform: rotate(-0.7deg);
  }
  to {
    transform: rotate(0.9deg) scaleY(1.012);
  }
}

@keyframes hop {
  from {
    transform: translateY(0);
  }
  to {
    transform: translateY(-5%) rotate(1.5deg);
  }
}

@keyframes wave {
  0%,
  64%,
  100% {
    transform: rotate(0);
  }
  8%,
  24%,
  40% {
    transform: rotate(-7deg);
  }
  16%,
  32%,
  48% {
    transform: rotate(5deg);
  }
}

@keyframes blink {
  0%,
  94.9% {
    opacity: 0;
  }
  95%,
  97.6% {
    opacity: 1;
  }
  97.7%,
  100% {
    opacity: 0;
  }
}
</style>
