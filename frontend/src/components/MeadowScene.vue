<script setup>
/*
 * The landscape behind the top of every page: sky, clouds, hills, trees and a small house. At night (dark theme) the
 * stars, the moon and the lights in the house come on. All colours are tokens (main.css, "Scene").
 * Default slot = standing in the meadow, behind the front hill (the character). `over` = in front of everything (text).
 */
// Trees on the hills: x, y of the foot, scale, round or pointed.
const pines = [
  [560, 190, 0.8], [592, 184, 1.05], [664, 182, 0.7], [1012, 196, 0.95], [1048, 198, 1.2], [1080, 206, 0.8],
  [150, 196, 1.1], [186, 190, 0.8], [300, 192, 1], [1330, 178, 1.15], [1368, 176, 0.85], [1470, 186, 1.05],
]
const rounds = [[626, 180, 0.9], [980, 206, 0.75], [240, 186, 1], [1410, 178, 0.95]]
const stars = [[610, 40, 2], [668, 92, 1.4], [742, 26, 1.7], [830, 60, 1.3], [958, 34, 2], [1010, 108, 1.4], [420, 52, 1.8], [260, 90, 1.5], [90, 40, 2], [1180, 50, 1.8], [1320, 96, 1.4], [1500, 44, 2]]
const tufts = [[90, 298], [330, 284], [612, 290], [700, 288], [806, 292], [948, 296], [1150, 288], [1390, 284], [1540, 290]]
</script>

<template>
  <div class="scene">
    <svg class="back" viewBox="0 0 1600 340" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <radialGradient id="mw-hill" cx="0.42" cy="0.08" r="0.95">
          <stop offset="0" class="s-hill-hi" /><stop offset="0.42" class="s-hill" /><stop offset="1" class="s-hill-lo" />
        </radialGradient>
        <linearGradient id="mw-ground" x2="0" y2="1">
          <stop offset="0" class="s-ground-hi" /><stop offset="0.55" class="s-ground" />
        </linearGradient>
        <linearGradient id="mw-leaf" x2="1" y2="0.4">
          <stop offset="0" class="s-leaf-hi" /><stop offset="1" class="s-leaf" />
        </linearGradient>
        <linearGradient id="mw-cloud" x2="0" y2="1">
          <stop offset="0.3" class="s-cloud" /><stop offset="1" class="s-cloud-lo" />
        </linearGradient>
        <g id="mw-pine">
          <rect x="-2.5" y="-8" width="5" height="10" rx="2" fill="#7a5233" />
          <path d="M0 -30 L15 -8 Q0 -2 -15 -8Z M0 -42 L12 -21 Q0 -15 -12 -21Z M0 -52 L8.5 -34 Q0 -29 -8.5 -34Z" fill="url(#mw-leaf)" stroke="url(#mw-leaf)" stroke-width="3" stroke-linejoin="round" />
        </g>
        <g id="mw-round">
          <rect x="-2.5" y="-14" width="5" height="16" rx="2" fill="#7a5233" />
          <circle cx="0" cy="-28" r="16" fill="url(#mw-leaf)" /><circle cx="-10" cy="-19" r="10" fill="url(#mw-leaf)" /><circle cx="10" cy="-19" r="10" fill="url(#mw-leaf)" />
        </g>
        <g id="mw-cloud-shape" fill="url(#mw-cloud)">
          <circle cx="0" cy="0" r="17" /><circle cx="22" cy="-11" r="23" /><circle cx="48" cy="-3" r="19" /><rect x="-16" y="-3" width="83" height="20" rx="10" />
        </g>
      </defs>

      <g class="night">
        <circle v-for="[x, y, r] in stars" :key="x" :cx="x" :cy="y" :r="r" class="star" :style="{ animationDelay: `${-(x % 7) * 0.6}s` }" />
        <path d="M1146 60a26 26 0 1 0 26 34a21 21 0 0 1 -26 -34Z" fill="#f6efcf" />
      </g>
      <circle class="sun" cx="1150" cy="78" r="24" fill="#fff3c4" />

      <path class="far" d="M0 236Q190 148 410 206T820 186T1230 204T1600 168V340H0Z" />

      <g class="cloud slow"><use href="#mw-cloud-shape" x="612" y="196" /><use href="#mw-cloud-shape" transform="translate(240 120) scale(0.8)" /></g>
      <g class="cloud"><use href="#mw-cloud-shape" x="936" y="184" /><use href="#mw-cloud-shape" transform="translate(1280 110) scale(0.9)" /></g>

      <use v-for="[x, y, s] in pines" :key="`p${x}`" href="#mw-pine" :transform="`translate(${x} ${y}) scale(${s})`" />
      <use v-for="[x, y, s] in rounds" :key="`r${x}`" href="#mw-round" :transform="`translate(${x} ${y}) scale(${s})`" />

      <ellipse cx="225" cy="390" rx="300" ry="208" fill="url(#mw-hill)" />
      <ellipse cx="1400" cy="386" rx="310" ry="216" fill="url(#mw-hill)" />
      <ellipse cx="1030" cy="372" rx="200" ry="180" fill="url(#mw-hill)" />

      <!-- The house. -->
      <g transform="translate(742 196)">
        <path d="M-22 22V-2H22V22Z" fill="#f3e2c3" /><path d="M6 22V-2H22V22Z" fill="#dcc49c" />
        <path d="M-30 0Q-16 -8 -8 -24H10Q18 -8 30 0Q0 7 -30 0Z" fill="#c4693a" /><path d="M10 -24Q18 -8 30 0Q20 3 8 4Z" fill="#a45229" />
        <rect x="12" y="-31" width="6" height="14" rx="1.5" fill="#8a5a3c" />
        <circle class="window" cx="-11" cy="9" r="4.5" /><path d="M-3 22V11a5 5 0 0 1 10 0V22Z" fill="#7a4a2c" /><circle class="window" cx="15" cy="9" r="3.5" />
      </g>

      <ellipse cx="650" cy="372" rx="215" ry="186" fill="url(#mw-hill)" />
    </svg>

    <slot />

    <svg class="front" viewBox="0 0 1600 340" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path d="M0 300Q210 262 470 288T900 290T1280 280T1600 290V340H0Z" fill="url(#mw-ground)" />
      <g class="grass">
        <path v-for="[x, y] in tufts" :key="x" :d="`M${x} ${y + 8}q-2 -9 -8 -13m8 13q0 -10 1 -16m-1 16q3 -8 9 -11`" />
      </g>
      <g v-for="[x, y, c] in [[652, 297, '#ffffff'], [676, 301, '#ffd98a'], [902, 301, '#ffffff'], [880, 305, '#f6b9a5'], [400, 296, '#ffffff'], [1230, 292, '#ffd98a']]" :key="x" :fill="c">
        <circle :cx="x - 2.6" :cy="y" r="2.3" /><circle :cx="x + 2.6" :cy="y" r="2.3" /><circle :cx="x" :cy="y - 2.6" r="2.3" /><circle :cx="x" :cy="y + 2.6" r="2.3" />
        <circle :cx="x" :cy="y" r="1.7" fill="#c78a1e" />
      </g>
    </svg>

    <slot name="over" />
  </div>
</template>

<style scoped>
.scene {
  position: relative;
  overflow: hidden;
  /* The first stretch is flat, so it meets the status strip (App.vue) without an edge. */
  background: linear-gradient(var(--sky-top) 0 var(--top-inset), var(--sky-mid) 55%, var(--sky-low) 92%);
}

.back,
.front {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  width: 100%;
  max-width: none;
  height: min(100%, 360px);
  pointer-events: none;
}

.s-hill-hi { stop-color: var(--hill-hi); }
.s-hill { stop-color: var(--hill); }
.s-hill-lo { stop-color: var(--hill-lo); }
.s-ground-hi { stop-color: var(--ground-hi); }
.s-ground { stop-color: var(--ground); }
.s-leaf-hi { stop-color: var(--leaf-hi); }
.s-leaf { stop-color: var(--leaf); }
.s-cloud { stop-color: var(--cloud); }
.s-cloud-lo { stop-color: var(--cloud-lo); }

.far {
  fill: var(--hill-far);
}

.window {
  fill: var(--window);
}

.night {
  opacity: var(--night);
}

.sun {
  opacity: calc(0.9 - var(--night));
}

.star {
  fill: #ffffff;
  animation: twinkle 3.6s ease-in-out infinite alternate;
}

.cloud {
  opacity: 0.92;
  animation: drift 38s ease-in-out infinite alternate;
}

.cloud.slow {
  animation-duration: 56s;
  animation-direction: alternate-reverse;
}

.grass {
  fill: none;
  stroke: var(--ground-hi);
  stroke-width: 2.6;
  stroke-linecap: round;
}

@keyframes drift {
  from { transform: translateX(-46px); }
  to { transform: translateX(46px); }
}

@keyframes twinkle {
  to { opacity: 0.25; }
}
</style>
