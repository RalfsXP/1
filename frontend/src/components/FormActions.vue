<script setup>
// Bottom of the create/edit forms: what went wrong, Delete (two taps) and Save. `state` = useSaveForm (lib/form.js).
defineProps({
  state: { type: Object, required: true },
  disabled: { type: Boolean, default: false },
  canDelete: { type: Boolean, default: false },
})
defineEmits(['remove'])
</script>

<template>
  <div class="foot">
    <ul v-if="state.errors.value.length" class="note bad" role="alert">
      <li v-for="msg in state.errors.value" :key="msg">{{ msg }}</li>
    </ul>
    <div class="actions">
      <button v-if="canDelete" type="button" class="btn btn-lg" :class="state.confirmingDelete.value ? 'btn-danger' : 'btn-ghost'" :disabled="state.saving.value" @click="$emit('remove')">
        {{ state.confirmingDelete.value ? $t('goal.confirmDelete') : $t('goal.delete') }}
      </button>
      <button type="submit" class="btn btn-primary btn-lg" :disabled="state.saving.value || disabled">
        {{ state.saving.value ? $t('goal.saving') : $t('goal.save') }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.foot {
  display: grid;
  gap: 14px;
  margin-top: 4px;
}

.note {
  list-style: none;
}

.actions {
  display: flex;
  gap: 10px;
}

.btn {
  flex: 1;
}

.btn-primary {
  flex: 1.5;
}
</style>
