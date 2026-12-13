<script setup>
import { MoonIcon, SunIcon } from '@heroicons/vue/24/outline'
import { theme, toggleTheme } from '@/lib/theme'
</script>

<template>
  <button
    type="button"
    class="icon-btn"
    :aria-label="theme === 'dark' ? $t('common.themeToLight') : $t('common.themeToDark')"
    :title="theme === 'dark' ? $t('common.themeToLight') : $t('common.themeToDark')"
    @click="toggleTheme"
  >
    <SunIcon v-if="theme === 'dark'" aria-hidden="true" />
    <MoonIcon v-else aria-hidden="true" />
  </button>
</template>
