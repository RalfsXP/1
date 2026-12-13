<script setup>
import { RouterLink } from 'vue-router'
import BuddyFigure from '@/components/BuddyFigure.vue'
import MeadowScene from '@/components/MeadowScene.vue'
import SpeechBubble from '@/components/SpeechBubble.vue'
</script>

<template>
  <main class="landing">
    <MeadowScene class="scene">
      <div class="stand"><span class="halo" /><BuddyFigure pose="wave" /></div>
      <template #over>
        <h1>Merkis</h1>
        <div class="says"><SpeechBubble :text="$t('buddy.landing')" tail="down" /></div>
      </template>
    </MeadowScene>
    <div class="actions">
      <RouterLink :to="{ name: 'register' }" class="btn btn-lg btn-primary">{{ $t('landing.signup') }}</RouterLink>
      <RouterLink :to="{ name: 'login' }" class="btn btn-lg btn-ghost">{{ $t('landing.login') }}</RouterLink>
    </div>
  </main>
</template>

<style scoped>
.landing {
  --figure: min(96vw, 430px, calc(var(--app-h) * 0.5));
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  height: var(--app-h);
  overflow: hidden;
  background: var(--sheet);
}

h1 {
  position: absolute;
  top: calc(var(--top-inset) + 18px);
  right: 0;
  left: 0;
  margin: 0;
  color: var(--on-sky);
  font-size: 1.5rem;
  font-weight: 800;
  text-align: center;
}

.stand {
  position: absolute;
  bottom: 34px;
  left: 50%;
  width: var(--figure);
  /* Her waving hand makes the picture wider on the left: shift so her face is in the middle. */
  transform: translateX(-56%);
}

.halo {
  position: absolute;
  inset: -16% -18% 0;
  background: radial-gradient(closest-side, var(--glow), transparent);
}

.stand > .buddy {
  position: relative;
}

.says {
  position: absolute;
  bottom: calc(34px + var(--figure) * 0.975 + 12px);
  left: 50%;
  width: max-content;
  max-width: 78vw;
  font-size: 1.1rem;
  transform: translateX(-62%);
}

.says :deep(.bubble) {
  font-size: 1.1rem;
}

.actions {
  position: relative;
  z-index: 1;
  display: grid;
  gap: 10px;
  margin-top: -32px;
  padding: 26px 20px max(26px, calc(env(safe-area-inset-bottom) + 8px));
  border-radius: 34px 34px 0 0;
  background: var(--sheet);
  animation: lift 0.6s cubic-bezier(0.32, 0.72, 0, 1) backwards;
}

@keyframes lift {
  from {
    transform: translateY(100%);
  }
}

@media (min-width: 640px) {
  .actions {
    grid-template-columns: repeat(2, 200px);
    justify-content: center;
    padding: 30px 20px 34px;
  }
}
</style>
