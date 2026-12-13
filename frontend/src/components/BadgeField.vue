<script setup>
import BadgePicker from '@/components/BadgePicker.vue'
import Expand from '@/components/Expand.vue'
import GoalBadge from '@/components/GoalBadge.vue'
import { categoryStyle } from '@/lib/goals'

// Badge part of the goal and event forms: a preview, "Custom badge" on/off, and the picker while it's on.
// `form` holds customBadge, color and icon; off = the look of `category`.
const props = defineProps({
  form: { type: Object, required: true },
  category: { type: String, required: true },
  title: { type: String, required: true },
})

function toggle(e) {
  const on = e.target.checked
  Object.assign(props.form, { customBadge: on }, on ? {} : categoryStyle(props.category))
}
</script>

<template>
  <div class="form-field">
    <label class="toggle">
      <span>{{ $t('goal.customBadge') }}</span>
      <input type="checkbox" class="switch-input" :checked="form.customBadge" @change="toggle" />
    </label>
    <div class="preview"><GoalBadge :title="title" :color="form.color" :icon="form.icon" /></div>
  </div>
  <Expand>
    <BadgePicker v-if="form.customBadge" v-model:color="form.color" v-model:icon="form.icon" />
  </Expand>
</template>

<style scoped>
.preview {
  display: flex;
  min-width: 0;
}
</style>
