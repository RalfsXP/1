<script setup>
import { Analytics } from '@vercel/analytics/vue'
import { started } from '@/lib/boot'
</script>

<template>
  <Analytics />
  <!-- Sky behind the phone's clock. Solid on purpose: iOS 26 blurs the top edge of a Home Screen app unless something opaque covers it. -->
  <div class="status-strip" aria-hidden="true" />
  <RouterView v-slot="{ Component, route }">
    <!-- viewKey keeps the shell (and the login page) mounted between its routes. -->
    <component :is="Component" v-if="Component && started" :key="route.meta.viewKey ?? route.path" />
  </RouterView>
</template>

<style scoped>
.status-strip {
  position: fixed;
  top: 0;
  right: 0;
  left: 0;
  z-index: 60;
  height: max(4px, var(--top-inset));
  background: var(--sky-top);
}

@media (hover: hover) {
  .status-strip {
    display: none;
  }
}
</style>
