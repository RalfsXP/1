<script setup>
import { useRouter } from 'vue-router'
import AppLogo from '@/components/AppLogo.vue'
import LanguageSwitch from '@/components/LanguageSwitch.vue'
import ThemeToggle from '@/components/ThemeToggle.vue'
import { withLoader } from '@/lib/loader'

const router = useRouter()

// Short loading screen (logo) before showing the login / sign-up page.
const open = (name) => withLoader(() => router.push({ name }))
</script>

<template>
  <div class="landing">
    <header class="top">
      <div class="controls">
        <LanguageSwitch />
        <ThemeToggle />
      </div>
    </header>

    <main class="hero">
      <h1 class="brand rise"><AppLogo /><span class="visually-hidden">Merkis</span></h1>
      <div class="actions rise">
        <button type="button" class="btn btn-primary btn-lg" @click="open('register')">{{ $t('landing.signup') }}</button>
        <button type="button" class="btn btn-ghost btn-lg" @click="open('login')">{{ $t('landing.login') }}</button>
      </div>
    </main>
  </div>
</template>

<style scoped>
/* Exactly one screen tall: the landing page never scrolls. Controls top right, the big "m" in the middle of the
   photo, the sign-up / login buttons in easy thumb reach above the bottom edge. */
.landing {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  gap: 8px;
  height: 100vh;
  height: var(--app-h);
  padding: max(16px, var(--top-inset)) 20px max(24px, env(safe-area-inset-bottom));
  overflow: hidden;
}

.top {
  display: flex;
  justify-content: flex-end;
}

.controls {
  display: flex;
  align-items: center;
  gap: 8px;
}

.hero {
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  justify-items: center;
  gap: clamp(16px, 3.5dvh, 36px);
  min-height: 0;
  padding: clamp(4px, 2dvh, 24px) 0 clamp(36px, 12dvh, 120px);
}

.brand {
  align-self: center;
  margin: 0;
  font-size: clamp(4rem, 21vw, 5.6rem);
}

.actions {
  display: grid;
  gap: 10px;
  width: min(420px, 100%);
  animation-delay: 0.12s;
}

@media (min-width: 640px) {
  .landing {
    padding: 24px 32px 40px;
  }

  .brand {
    font-size: 6.4rem;
  }

  .actions {
    grid-template-columns: 1fr 1fr;
    width: 440px;
  }
}
</style>
