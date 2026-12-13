<script setup>
import { onMounted, ref } from 'vue'
import { collapseOut, expandIn } from '@/lib/motion'

// A `.list` whose rows rise in one after another; afterwards added rows open, removed ones close and reordered ones slide.
const settled = ref(false)
onMounted(() => setTimeout(() => (settled.value = true), 900))
const onEnter = (el, done) => (settled.value ? expandIn(el, done) : done())
</script>

<template>
  <TransitionGroup tag="ul" name="list" class="list" :class="{ intro: !settled }" @enter="onEnter" @leave="collapseOut">
    <slot />
  </TransitionGroup>
</template>
