<script setup>
import { onBeforeUnmount, onMounted } from 'vue'
import { reducedMotion } from '@/lib/motion'

/*
 * Intro of /music and /spotify (v2.0, ~3 s, every visit, tap to skip): the mērķis sticker shrinks into the label of a vinyl record that spins
 * up, its butter dot pops off as the first note, pastel notes float up out of the record and rings pulse to the beat;
 * then it all leaves and the page (already loading underneath) shows. SVG + CSS keyframes (transform/opacity only).
 * Not Spotify's logo on purpose: their brand rules forbid recolouring or altering it.
 *
 * Timeline: 0–0.45 s sticker pops in · 0.6–1.1 s it shrinks into the label while the record grows behind it ·
 * 0.95–2.65 s record spins · 1.0–2.6 s notes rise, rings pulse · 2.55 s everything leaves · 3.15 s done.
 */
const emit = defineEmits(['done'])
let timer = null

function done() {
  clearTimeout(timer)
  emit('done')
}

onMounted(() => {
  if (reducedMotion()) return done()
  timer = setTimeout(done, 3150)
})
onBeforeUnmount(() => clearTimeout(timer))

// Floating notes: where they start (around the record), how far they drift sideways, their pastel, when they go.
const NOTES = [
  { kind: 'one', x: 100, y: 150, dx: -38, tint: 'lav', delay: 1.0, turn: -18 },
  { kind: 'two', x: 140, y: 148, dx: 34, tint: 'peach', delay: 1.18, turn: 14 },
  { kind: 'one', x: 122, y: 140, dx: 6, tint: 'mint', delay: 1.36, turn: 10 },
  { kind: 'one', x: 82, y: 168, dx: -52, tint: 'sky', delay: 1.55, turn: -24 },
  { kind: 'two', x: 156, y: 166, dx: 50, tint: 'rose', delay: 1.7, turn: 20 },
  { kind: 'one', x: 112, y: 150, dx: -14, tint: 'butter', delay: 1.86, turn: -8 },
]
</script>

<template>
  <div class="sp-intro" aria-hidden="true" @click="done">
    <svg class="stage" viewBox="0 0 240 300">
      <defs>
        <!-- An eighth note and a pair of beamed notes, head at 0,0. -->
        <g id="sp-note-one">
          <path class="note-ink" d="M5.4 0V-30C11-27 17-23 15.5-14" />
          <ellipse class="note-head" cx="0" cy="0" rx="7.2" ry="5.4" transform="rotate(-22)" />
        </g>
        <g id="sp-note-two">
          <path class="note-ink" d="M5.4 0V-30L25.4-35V-5" />
          <path class="note-beam" d="M5.4-30L25.4-35V-30.5L5.4-25.5Z" />
          <ellipse class="note-head" cx="0" cy="0" rx="7.2" ry="5.4" transform="rotate(-22)" />
          <ellipse class="note-head" cx="20" cy="-5" rx="7.2" ry="5.4" transform="rotate(-22 20 -5)" />
        </g>
      </defs>

      <!-- Beat rings pulsing out of the record. -->
      <circle class="ring r1" cx="120" cy="190" r="72" />
      <circle class="ring r2" cx="120" cy="190" r="72" />
      <circle class="ring r3" cx="120" cy="190" r="72" />

      <g class="spin">
        <!-- The record: grows in behind the sticker. -->
        <g class="record">
          <circle cx="120" cy="190" r="72" class="vinyl" />
          <circle cx="120" cy="190" r="64" class="groove" />
          <circle cx="120" cy="190" r="56" class="groove" />
          <circle cx="120" cy="190" r="48" class="groove" />
          <circle cx="120" cy="190" r="40" class="groove" />
          <!-- Light catching the grooves (turns with it, so the spin shows). -->
          <path class="sheen" d="M120 190L69 139A72 72 0 0 1 120 118Z" />
          <path class="sheen" d="M120 190L171 241A72 72 0 0 1 120 262Z" />
        </g>

        <!-- The sticker, which becomes the record's label. -->
        <g class="label">
          <g transform="translate(120 190) rotate(-8) scale(2) translate(-26 -26)">
            <rect x="4" y="4" width="44" height="44" rx="15" class="tile" />
            <path class="m" d="M14.5 34V23.5c0-2.4 1.8-4.2 4-4.2s4 1.8 4 4.2V34M22.5 23.5c0-2.4 1.8-4.2 4-4.2s4 1.8 4 4.2V34" />
          </g>
        </g>
      </g>

      <!-- The butter dot pops off the sticker and floats away as the first note. -->
      <g class="dot-fly">
        <g transform="translate(120 190) scale(2) translate(-26 -26)">
          <circle class="dot" cx="40" cy="36" r="6.5" />
        </g>
      </g>

      <g
        v-for="(n, i) in NOTES"
        :key="i"
        class="note"
        :style="{ '--dx': `${n.dx}px`, '--turn': `${n.turn}deg`, '--tint': `var(--${n.tint})`, animationDelay: `${n.delay}s` }"
      >
        <use :href="`#sp-note-${n.kind}`" :transform="`translate(${n.x} ${n.y})`" />
      </g>
    </svg>
  </div>
</template>

<style scoped>
.sp-intro {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 90;
  display: grid;
  place-items: center;
  width: 100vw;
  height: var(--app-h);
  background: var(--bg);
  cursor: pointer;
  animation: intro-out 0.35s ease 2.8s forwards;
}

.stage {
  width: min(66vw, 300px);
  overflow: visible;
  animation:
    stage-in 0.45s var(--spring) backwards,
    stage-out 0.4s var(--ease) 2.55s forwards;
}

/* ---------- Sticker (same look as LogoMark) ---------- */
.tile {
  fill: var(--lav);
  stroke: var(--ink);
  stroke-width: 2.5;
}

.m {
  fill: none;
  stroke: var(--ink);
  stroke-width: 3.6;
  stroke-linecap: round;
}

.dot {
  fill: var(--butter);
  stroke: var(--ink);
  stroke-width: 2.5;
}

/* ---------- Sticker → label, record grows behind it, then it spins ---------- */
.label {
  transform: scale(0.42);
  transform-box: view-box;
  transform-origin: 120px 190px;
  animation: to-label 0.5s var(--spring) 0.6s backwards;
}

@keyframes to-label {
  from {
    transform: none;
  }
}

.record {
  transform-box: view-box;
  transform-origin: 120px 190px;
  animation: record-in 0.6s var(--spring) 0.62s backwards;
}

@keyframes record-in {
  from {
    opacity: 0;
    transform: scale(0.3);
  }
}

.spin {
  transform: rotate(600deg);
  transform-box: view-box;
  transform-origin: 120px 190px;
  animation: spin 1.7s cubic-bezier(0.45, 0, 0.25, 1) 0.95s backwards;
}

@keyframes spin {
  from {
    transform: none;
  }
}

/* A record is black in both themes; its edge and grooves use the cream so it still reads on the dark ground. */
.vinyl {
  fill: var(--ink);
  stroke: var(--paper);
  stroke-opacity: 0.25;
  stroke-width: 1.5;
}

.groove {
  fill: none;
  stroke: var(--paper);
  stroke-opacity: 0.12;
  stroke-width: 1;
}

.sheen {
  fill: var(--paper);
  opacity: 0.1;
}

/* ---------- Dot pops off ---------- */
.dot-fly {
  opacity: 0;
  transform-box: fill-box;
  transform-origin: center;
  animation: dot-fly 0.75s var(--ease) 0.62s backwards;
}

@keyframes dot-fly {
  from {
    opacity: 1;
    transform: none;
  }
  35% {
    opacity: 1;
    transform: translate(10px, -26px) scale(1.25);
  }
  to {
    opacity: 0;
    transform: translate(24px, -96px) scale(0.6);
  }
}

/* ---------- Notes float up with a sway (pastel heads, lines in --fg: ink on light, cream on dark) ---------- */
.note {
  --tint: var(--lav);
  opacity: 0;
  transform-box: fill-box;
  transform-origin: center;
  animation: float 1.35s cubic-bezier(0.2, 0.6, 0.35, 1) backwards;
}

@keyframes float {
  0% {
    opacity: 0;
    transform: translate(0, 10px) scale(0.3) rotate(0deg);
  }
  18% {
    opacity: 1;
    transform: translate(calc(var(--dx) * 0.2), -24px) scale(1.05) rotate(calc(var(--turn) * -0.5));
  }
  55% {
    opacity: 1;
    transform: translate(calc(var(--dx) * 0.75), -78px) scale(1) rotate(var(--turn));
  }
  100% {
    opacity: 0;
    transform: translate(var(--dx), -128px) scale(0.85) rotate(calc(var(--turn) * -0.4));
  }
}

.note-head {
  fill: var(--tint);
  stroke: var(--fg);
  stroke-width: 2.2;
}

.note-ink {
  fill: none;
  stroke: var(--fg);
  stroke-width: 2.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.note-beam {
  fill: var(--fg);
}

/* ---------- Beat rings ---------- */
.ring {
  fill: none;
  stroke-width: 3;
  opacity: 0;
  transform-box: view-box;
  transform-origin: 120px 190px;
  animation: ring 0.95s var(--ease) backwards;
}

.r1 {
  stroke: var(--lav);
  animation-delay: 1.1s;
}

.r2 {
  stroke: var(--peach);
  animation-delay: 1.5s;
}

.r3 {
  stroke: var(--mint);
  animation-delay: 1.9s;
}

/* Starts invisible: with backwards fill the first frame also shows while the ring waits for its beat. */
@keyframes ring {
  from {
    opacity: 0;
    transform: scale(0.96);
  }
  12% {
    opacity: 0.9;
    transform: scale(1);
  }
  to {
    opacity: 0;
    transform: scale(1.55);
  }
}

/* ---------- In and out ---------- */
@keyframes stage-in {
  from {
    opacity: 0;
    transform: scale(0.5);
  }
}

@keyframes stage-out {
  to {
    opacity: 0;
    transform: translateY(-14px) scale(0.92);
  }
}

@keyframes intro-out {
  to {
    opacity: 0;
    visibility: hidden;
  }
}
</style>
