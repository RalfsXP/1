<script setup>
import { ref, useId } from 'vue'
import { ChevronRightIcon } from '@heroicons/vue/20/solid'
import Expand from '@/components/Expand.vue'

// A collapsible group ("Completed 3", "Past 2").
const props = defineProps({
  title: { type: String, required: true },
  count: { type: Number, default: null },
  open: { type: Boolean, default: false },
})
const isOpen = ref(props.open)
const id = useId()
</script>

<template>
  <section class="fold" :class="{ open: isOpen }">
    <button type="button" class="head section-title" :aria-expanded="isOpen" :aria-controls="id" @click="isOpen = !isOpen">
      <ChevronRightIcon aria-hidden="true" />{{ title }}<span v-if="count !== null" class="count num">{{ count }}</span>
    </button>
    <Expand>
      <div v-if="isOpen" :id="id" class="body"><slot /></div>
    </Expand>
  </section>
</template>

<style scoped>
.head {
  display: flex;
  align-items: center;
  gap: 4px;
  min-height: 44px;
  margin-left: -4px;
  padding: 0 8px 0 0;
  border: 0;
  background: none;
  font-family: inherit;
}

.head svg {
  width: 24px;
  height: 24px;
  color: var(--accent-text);
  transition: transform 0.35s var(--spring);
}

.open .head svg {
  transform: rotate(90deg);
}

.body {
  padding-top: 8px;
}
</style>
