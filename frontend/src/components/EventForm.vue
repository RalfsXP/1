<script setup>
import { computed, reactive, watch } from 'vue'
import BadgeField from '@/components/BadgeField.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import DatePicker from '@/components/DatePicker.vue'
import FormActions from '@/components/FormActions.vue'
import SegmentedControl from '@/components/SegmentedControl.vue'
import { editor } from '@/lib/editor'
import { REPEATS, createEvent, deleteEvent, updateEvent } from '@/lib/events'
import { useSaveForm } from '@/lib/form'
import { categoryStyle, paletteColor } from '@/lib/goals'
import { t } from '@/lib/i18n'
import { todayISO } from '@/lib/timeLeft'

// Create or edit an event (lib/editor.js: editor.item, or a new one with editor.defaults.date).
const props = defineProps({ open: { type: Boolean, default: false } })
const emit = defineEmits(['close'])

const form = reactive({})
const state = useSaveForm(() => emit('close'))
// Kept while the sheet slides away, even if the other form opens next.
const item = computed((old) => (props.open ? editor.item : old))

function reset() {
  const ev = item.value
  const style = categoryStyle('event')
  Object.assign(form, {
    title: ev?.title ?? '',
    date: ev?.date ?? editor.defaults.date ?? todayISO.value,
    time: ev?.time ?? '',
    repeat: ev?.repeat ?? null,
    customBadge: Boolean(ev?.badge_color || ev?.badge_icon),
    color: paletteColor(ev?.badge_color) ?? style.color,
    icon: ev?.badge_icon ?? style.icon,
  })
  state.reset()
}
watch(() => props.open, (open) => open && reset(), { immediate: true })

const repeatOptions = computed(() => [
  { value: null, label: t('events.once') },
  ...REPEATS.map((r) => ({ value: r, label: t(`periods.short.${r}`), aria: t(`periods.every.${r}`) })),
])

const payload = () => ({
  title: form.title.trim(),
  date: form.date,
  time: form.time || null,
  repeat: form.repeat,
  badge_color: form.customBadge ? form.color : null,
  badge_icon: form.customBadge ? form.icon : null,
})

function save() {
  if (!form.title.trim() || !form.date) return
  state.submit(() => (item.value ? updateEvent(item.value.id, payload()) : createEvent(payload())))
}
const remove = () => state.remove(() => deleteEvent(item.value.id))
</script>

<template>
  <BottomSheet :open="open" :title="item ? $t('events.edit') : $t('events.new')" @close="emit('close')">
    <form class="form" novalidate @submit.prevent="save">
      <label class="form-field">
        <span class="form-label">{{ $t('events.name') }}</span>
        <input v-model="form.title" class="input" type="text" maxlength="120" required enterkeyhint="done" />
      </label>

      <div class="form-field">
        <span class="form-label">{{ $t('events.date') }}</span>
        <DatePicker v-model="form.date" mode="day" />
      </div>

      <div class="form-field">
        <span class="form-label">{{ $t('events.time') }}</span>
        <div class="time">
          <input v-model="form.time" class="input" type="time" :aria-label="$t('events.time')" />
          <button v-if="form.time" type="button" class="link" @click="form.time = ''">{{ $t('picker.clear') }}</button>
          <span v-else class="hint">{{ $t('events.allDay') }}</span>
        </div>
      </div>

      <div class="form-field">
        <span class="form-label">{{ $t('events.repeat') }}</span>
        <SegmentedControl v-model="form.repeat" :options="repeatOptions" :label="$t('events.repeat')" />
      </div>

      <BadgeField :form="form" category="event" :title="form.title || $t('events.name')" />
      <FormActions :state="state" :disabled="!form.title.trim()" :can-delete="!!item" @remove="remove" />
    </form>
  </BottomSheet>
</template>

<style scoped>
.time {
  display: flex;
  align-items: center;
  gap: 14px;
}

.time .input {
  width: 150px;
}
</style>
