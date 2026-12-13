<script setup>
import SegmentedControl from '@/components/SegmentedControl.vue'
import { changeLocale } from '@/lib/auth'
import { LOCALES, locale } from '@/lib/i18n'

const options = LOCALES.map((code) => ({ value: code, label: code.toUpperCase() }))
</script>

<template>
  <!-- Renders nothing while only one language is enabled (lib/i18n.js LOCALES). -->
  <SegmentedControl
    v-if="LOCALES.length > 1"
    :model-value="locale"
    :options="options"
    :label="$t('common.language')"
    @update:model-value="changeLocale"
  />
</template>
