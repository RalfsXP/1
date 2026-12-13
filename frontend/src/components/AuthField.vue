<script setup>
// Label + input + error message. The default slot sits inside the field (show-password button), `below` under it.
defineOptions({ inheritAttrs: false })
defineProps({
  id: { type: String, required: true },
  label: { type: String, required: true },
  error: { type: String, default: '' },
})
const value = defineModel({ type: String, default: '' })
</script>

<template>
  <div class="form-field">
    <label class="form-label" :for="id">{{ label }}</label>
    <div class="control">
      <input :id="id" v-model="value" class="input" v-bind="$attrs" required :aria-invalid="!!error" :aria-describedby="error ? `${id}-error` : undefined" />
      <slot />
    </div>
    <p v-if="error" :id="`${id}-error`" class="error">{{ error }}</p>
    <slot name="below" />
  </div>
</template>

<style scoped>
.control {
  position: relative;
}

.error {
  margin: 0;
  padding-left: 4px;
  color: var(--danger);
  font-size: 0.9rem;
  font-weight: 600;
}
</style>
