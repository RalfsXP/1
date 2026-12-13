<script setup>
import { XMarkIcon } from '@heroicons/vue/24/outline'
import Expand from '@/components/Expand.vue'
import { dismissHoldHint, holdHintDismissed, touchUI } from '@/lib/input'

// Touch devices only: explains tap = done, hold = edit until dismissed once.
</script>

<template>
  <Expand>
    <p v-if="touchUI && !holdHintDismissed" class="note hold-hint">
      <span>{{ $t('goal.holdHint') }}</span>
      <button type="button" class="icon-btn" :aria-label="$t('nav.close')" @click="dismissHoldHint"><XMarkIcon aria-hidden="true" /></button>
    </p>
  </Expand>
</template>

<style scoped>
.hold-hint {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 4px 4px 18px;
  border-radius: 26px;
}

.icon-btn {
  background: none;
}
</style>
