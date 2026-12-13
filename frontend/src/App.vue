<script setup>
import { Analytics } from '@vercel/analytics/vue'
import AppVersion from '@/components/AppVersion.vue'
import LoadingScreen from '@/components/LoadingScreen.vue'
</script>

<template>
  <Analytics />
  <!-- The photo behind every page (main.css .scenery); pages and their glass move over it. -->
  <div class="scenery" aria-hidden="true" />
  <RouterView v-slot="{ Component, route }">
    <Transition name="page" mode="out-in">
      <component :is="Component" :key="route.meta.viewKey ?? route.path" />
    </Transition>
  </RouterView>

  <!-- The signed-in shell shows the version in its header (desktop) and menu (phones) instead. -->
  <!-- /spotify: the selection bubble sits in that corner (the version is in the phone menu there). -->
  <AppVersion v-if="$route.meta.viewKey !== 'app' && $route.name !== 'spotify'" />
  <LoadingScreen />
</template>

<style>
.page-enter-active {
  transition: opacity 0.3s ease, transform 0.45s var(--ease);
}

.page-leave-active {
  transition: opacity 0.15s ease;
}

.page-enter-from {
  opacity: 0;
  transform: translateY(12px);
}

.page-leave-to {
  opacity: 0;
}
</style>
