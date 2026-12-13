<script setup>
// Single source of truth: frontend/VERSION (inlined at build time).
import raw from '../../VERSION?raw'

const version = raw.trim()
</script>

<template>
  <span class="version num">{{ version }}</span>
</template>

<style scoped>
.version {
  color: var(--muted);
  font-size: 0.85rem;
  font-weight: 600;
}
</style>
