<script setup>
import BuddyFigure from '@/components/BuddyFigure.vue'
import MeadowScene from '@/components/MeadowScene.vue'
import SpeechBubble from '@/components/SpeechBubble.vue'
import { cheer } from '@/lib/buddy'

/*
 * Every signed-in page: the scene with the title, the character and what she says, and the white sheet that slides up over
 * it while scrolling. Slots: default = the sheet, `corner` = top right, `title` = after the title, `hero` = under the bubble.
 */
defineProps({
  title: { type: String, required: true },
  sub: { type: String, default: '' },
  say: { type: String, default: '' },
  tall: { type: Boolean, default: false },
  greet: { type: Boolean, default: false },
  wide: { type: Boolean, default: false }, // for the sheet
})
</script>

<template>
  <div class="scene-page" :class="{ tall }">
    <MeadowScene class="hero">
      <div class="stand"><span class="halo" /><BuddyFigure :greet="greet" /></div>
      <template #over>
        <div class="hero-in">
          <header class="top">
            <div class="titles">
              <h1>{{ title }}<slot name="title" /></h1>
              <p v-if="sub" class="sub">{{ sub }}</p>
            </div>
            <div v-if="$slots.corner" class="corner"><slot name="corner" /></div>
          </header>
          <div class="says">
            <SpeechBubble v-if="cheer || say" :text="cheer || say" />
            <slot name="hero" />
          </div>
        </div>
      </template>
    </MeadowScene>

    <div class="sheet">
      <!-- The sheet's top edge bulges in the middle, like one more hill. -->
      <svg class="edge" viewBox="0 0 400 36" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 36V33C0 18 13 11 32 11H104C146 11 158 1 200 1S254 11 296 11H368C387 11 400 18 400 33V36Z" />
      </svg>
      <div class="sheet-in"><div class="page" :class="{ wide }"><slot /></div></div>
    </div>
  </div>
</template>

<style scoped>
.scene-page {
  --hero: calc(var(--top-inset) + 214px);
  --figure: 182px;
}

.scene-page.tall {
  --hero: calc(var(--top-inset) + 344px);
  --figure: 278px;
}

/* Stays put while the sheet slides over it. */
.scene-page > .hero {
  position: sticky;
  top: 0;
  height: var(--hero);
}

.hero-in {
  position: absolute;
  inset: 0;
  max-width: 1120px;
  margin: 0 auto;
  padding: calc(var(--top-inset) + 12px) 18px 0;
  color: var(--on-sky);
}

.top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

h1 {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  margin: 0;
  font-size: 1.75rem;
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: -0.015em;
}

h1::first-letter,
.sub::first-letter {
  text-transform: uppercase;
}

.sub {
  margin: 2px 0 0;
  font-size: 0.95rem;
  font-weight: 600;
}

.corner {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
}

.says {
  display: grid;
  gap: 12px;
  justify-items: start;
  width: calc(100% - var(--figure) * 0.62);
  margin-top: 14px;
}

.stand {
  position: absolute;
  right: -20px;
  bottom: 24px;
  width: var(--figure);
}

/* A soft light behind her. */
.halo {
  position: absolute;
  inset: -12% -14% 0;
  background: radial-gradient(closest-side, var(--glow), transparent);
}

.stand > .buddy {
  position: relative;
}

.sheet {
  position: relative;
  z-index: 1;
  margin-top: -36px;
  animation: sheet-up 0.55s var(--sheet-ease) backwards;
}

.edge {
  width: 100%;
  max-width: none;
  height: 36px;
  margin-bottom: -1px;
  fill: var(--sheet);
}

.sheet-in {
  min-height: calc(var(--app-h) - var(--hero) + 1px);
  background: var(--sheet);
}

@keyframes sheet-up {
  from {
    transform: translateY(64px);
  }
}

@media (max-width: 359px) {
  .scene-page {
    --figure: 160px;
  }

  .scene-page.tall {
    --figure: 236px;
  }
}

@media (min-width: 860px) {
  .scene-page {
    --hero: 268px;
    --figure: 244px;
  }

  .scene-page.tall {
    --hero: 376px;
    --figure: 340px;
  }

  .hero-in {
    padding: 30px 32px 0;
  }

  h1 {
    font-size: 2.3rem;
  }

  .says {
    width: auto;
    max-width: 380px;
    /* Beside her, not at the far edge of the page. */
    margin: 18px 0 0 auto;
    transform: translateX(calc(var(--figure) * -0.86 - 24px));
  }

  .stand {
    right: max(32px, calc(50% - 528px));
  }

  .sheet {
    margin-top: -40px;
  }

  .edge {
    display: none;
  }

  .sheet-in {
    border-radius: 40px 40px 0 0;
    min-height: calc(var(--app-h) - var(--hero) + 40px);
  }
}
</style>
