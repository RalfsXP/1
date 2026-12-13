<script setup>
import { computed, reactive, watch } from 'vue'
import BadgeField from '@/components/BadgeField.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import DateField from '@/components/DateField.vue'
import DatePicker from '@/components/DatePicker.vue'
import Expand from '@/components/Expand.vue'
import FormActions from '@/components/FormActions.vue'
import PriorityFlag from '@/components/PriorityFlag.vue'
import SegmentedControl from '@/components/SegmentedControl.vue'
import { editor } from '@/lib/editor'
import { useSaveForm } from '@/lib/form'
import { PRIORITIES, categoryStyle, createGoal, deleteGoal, paletteColor, updateGoal } from '@/lib/goals'
import { t } from '@/lib/i18n'
import { PERIODS, periodEnd, periodStart, toISO } from '@/lib/periods'
import { todayISO } from '@/lib/timeLeft'

// Create or edit a goal (lib/editor.js: editor.item, or a new one with editor.defaults { period, date }).
const props = defineProps({ open: { type: Boolean, default: false } })
const emit = defineEmits(['close'])

const form = reactive({})
const state = useSaveForm(() => emit('close'))
// Kept while the sheet slides away, even if the other form opens next.
const item = computed((old) => (props.open ? editor.item : old))

const periodOptions = computed(() => PERIODS.map((p) => ({ value: p, label: t(`periods.short.${p}`) })))
const repeatOptions = computed(() => [
  { value: false, label: t('goal.once') },
  { value: true, label: t(`periods.every.${form.period ?? 'day'}`) },
])
const priorityOptions = computed(() => PRIORITIES.map((p) => ({ value: p, label: t(`priority.${p}`) })))

const pad = (n) => String(n).padStart(2, '0')
const timeOf = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`

function reset() {
  const g = item.value
  const defaults = { period: 'day', date: todayISO.value, ...editor.defaults }
  const period = g?.period ?? defaults.period
  const style = categoryStyle(period)
  Object.assign(form, {
    title: g?.title ?? '',
    notes: g?.notes ?? '',
    priority: g?.priority ?? 'low',
    period,
    // The day the user actually means; `date` is that day snapped to the period, so switching
    // Day → Year → Day comes back to the same day instead of 1 January.
    anchor: g?.period_start ?? defaults.date,
    date: toISO(periodStart(period, g?.period_start ?? defaults.date)),
    endDate: g?.period_end ?? g?.period_start ?? defaults.date,
    repeats: g?.repeats ?? false,
    repeatDays: g?.repeat_days ?? [],
    repeatUntil: g?.repeat_until ?? '',
    hasDeadline: Boolean(g?.due_at),
    dueDate: g?.due_at ? toISO(new Date(g.due_at)) : '',
    dueTime: g?.due_at ? timeOf(new Date(g.due_at)) : '18:00',
    customBadge: Boolean(g?.badge_color || g?.badge_icon),
    color: paletteColor(g?.badge_color) ?? style.color,
    icon: g?.badge_icon ?? style.icon,
  })
  state.reset()
}

watch(() => props.open, (open) => open && reset(), { immediate: true })

// Until the user customises the badge, it follows the category's look.
function useCategoryBadge() {
  if (form.customBadge) return
  const style = categoryStyle(form.period)
  form.color = style.color
  form.icon = style.icon
}

/**
 * Switching type (a tap on the type pills) re-snaps the chosen day to the new period and
 * resets the badge. Done on the tap, not in a watcher: loading a goal into the form also
 * changes `form.period`, and that must not touch its saved dates.
 */
function choosePeriod(period) {
  if (period === form.period) return
  const previous = form.period
  const oldDate = form.date
  form.period = period
  useCategoryBadge()
  if (!form.anchor) return
  form.date = toISO(periodStart(period, form.anchor))
  if (period === 'custom') {
    // Coming from a week/month/year: keep that stretch as the custom range.
    form.repeats = false
    const end = previous !== 'day' && oldDate ? toISO(periodEnd(previous, oldDate)) : form.date
    form.endDate = end >= form.date ? end : form.date
  }
  if (form.repeatUntil) form.repeatUntil = toISO(periodStart(period, form.repeatUntil))
}

const start = computed(() => (form.date ? periodStart(form.period, form.date) : null))
/** Last day of the chosen period: an "earlier deadline" can't be after it. */
const lastDay = computed(() => (start.value && form.period !== 'custom' ? toISO(periodEnd(form.period, start.value)) : null))

watch(
  () => form.date,
  (date) => {
    if (!date) return
    // A pick in the calendar becomes the new anchor (period switches don't change it).
    if (toISO(periodStart(form.period, form.anchor)) !== date) form.anchor = date
    // Moving the start past "until" would make an empty series; a deadline must stay inside the period.
    if (form.repeatUntil && form.repeatUntil < date) form.repeatUntil = ''
    if (form.dueDate && (form.dueDate < date || (lastDay.value && form.dueDate > lastDay.value))) form.dueDate = ''
  },
)
const isCustom = computed(() => form.period === 'custom')

/** The repeating series as the date pickers draw it (later occurrences get a lighter band). */
const series = computed(() =>
  form.repeats && !isCustom.value && start.value
    ? {
        period: form.period,
        start: toISO(start.value),
        days: form.period === 'day' ? form.repeatDays : [],
        until: form.repeatUntil || null,
      }
    : null,
)

function toggleDay(day) {
  form.repeatDays = form.repeatDays.includes(day)
    ? form.repeatDays.filter((d) => d !== day)
    : [...form.repeatDays, day].sort()
}

const repeatSummary = computed(() =>
  form.period === 'day' && form.repeatDays.length && form.repeatDays.length < 7
    ? form.repeatDays.map((d) => t('common.weekdaysShort')[d - 1]).join(', ')
    : t(`periods.every.${form.period}`),
)

function payload() {
  const repeats = form.repeats
  return {
    title: form.title.trim(),
    notes: form.notes.trim() || null,
    priority: form.priority,
    period: form.period,
    period_start: toISO(start.value),
    period_end: isCustom.value ? form.endDate : null,
    repeats,
    repeat_days: repeats && form.period === 'day' && form.repeatDays.length ? form.repeatDays : null,
    repeat_until: repeats && form.repeatUntil ? form.repeatUntil : null,
    due_at:
      !repeats && !isCustom.value && form.hasDeadline && form.dueDate
        ? new Date(`${form.dueDate}T${form.dueTime || '23:59'}`).toISOString()
        : null,
    badge_color: form.customBadge ? form.color : null,
    badge_icon: form.customBadge ? form.icon : null,
  }
}

function save() {
  if (!form.title.trim() || !start.value) return
  state.submit(() => (item.value ? updateGoal(item.value.id, payload()) : createGoal(payload())))
}
const remove = () => state.remove(() => deleteGoal(item.value.id))
</script>

<template>
  <BottomSheet :open="open" :title="item ? $t('goal.edit') : $t('goal.new')" @close="emit('close')">
    <form class="form" novalidate @submit.prevent="save">
      <label class="form-field">
        <span class="form-label">{{ $t('goal.title') }}</span>
        <input v-model="form.title" class="input" type="text" maxlength="255" required enterkeyhint="done" />
      </label>

      <div class="form-field">
        <span class="form-label">{{ $t('goal.period') }}</span>
        <SegmentedControl :model-value="form.period" :options="periodOptions" :label="$t('goal.period')" @update:model-value="choosePeriod" />
      </div>

      <div class="form-field">
        <span class="form-label">{{ isCustom ? $t('goal.dates') : $t('goal.date') }}</span>
        <DatePicker v-model="form.date" v-model:end="form.endDate" :mode="form.period" :series="series" />
      </div>

      <Expand>
      <div v-if="!isCustom" class="sub">
        <div class="form-field">
          <span class="form-label">{{ $t('goal.repeat') }}</span>
          <SegmentedControl v-model="form.repeats" :options="repeatOptions" :label="$t('goal.repeat')" />
        </div>

        <Expand>
        <div v-if="form.repeats" class="sub">
          <Expand>
          <div v-if="form.period === 'day'" class="form-field">
            <span class="form-label">{{ $t('goal.onDays') }}</span>
            <div class="days" role="group" :aria-label="$t('goal.onDays')">
              <button
                v-for="(name, i) in $t('common.weekdaysShort')"
                :key="name"
                type="button"
                class="day-chip"
                :aria-label="$t('common.weekdays')[i]"
                :aria-pressed="form.repeatDays.includes(i + 1)"
                @click="toggleDay(i + 1)"
              >
                {{ name }}
              </button>
            </div>
            <span class="hint">{{ repeatSummary }}</span>
          </div>
          </Expand>
          <div class="form-field">
            <span class="form-label">{{ $t('goal.until') }}</span>
            <DateField v-model="form.repeatUntil" :label="$t('goal.until')" :mode="form.period" :min="form.date" :series="series" />
          </div>
        </div>
        </Expand>

        <Expand>
        <div v-if="!form.repeats" class="sub">
          <label class="toggle">
            <span>{{ $t('goal.deadline') }}</span>
            <input v-model="form.hasDeadline" type="checkbox" class="switch-input" />
          </label>
          <Expand>
          <div v-if="form.hasDeadline" class="deadline">
            <DateField v-model="form.dueDate" :label="$t('goal.deadline')" :min="form.date" :max="lastDay" />
            <input v-model="form.dueTime" class="input time" type="time" :aria-label="$t('goal.time')" />
          </div>
          </Expand>
        </div>
        </Expand>
      </div>
      </Expand>

      <div class="form-field">
        <span class="form-label">{{ $t('priority.label') }}</span>
        <SegmentedControl v-model="form.priority" :options="priorityOptions" :label="$t('priority.label')">
          <template #icon="{ option }"><PriorityFlag :priority="option.value" decorative /></template>
        </SegmentedControl>
      </div>

      <label class="form-field">
        <span class="form-label">{{ $t('goal.notes') }}</span>
        <textarea v-model="form.notes" class="input" maxlength="2000" rows="2" />
      </label>

      <BadgeField :form="form" :category="form.period" :title="form.title || $t('goal.title')" />
      <FormActions :state="state" :disabled="!form.title.trim()" :can-delete="!!item" @remove="remove" />
    </form>
  </BottomSheet>
</template>

<style scoped>
.sub {
  display: grid;
  gap: 20px;
}

.days {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 5px;
}

.day-chip {
  height: 46px;
  padding: 0;
  border: 0;
  border-radius: 16px;
  background: var(--soft);
  color: var(--muted);
  font-size: 0.86rem;
  font-weight: 700;
  transition: transform 0.3s var(--spring), background-color 0.15s;
}

.day-chip:active {
  transform: scale(0.9);
}

.day-chip[aria-pressed='true'] {
  background: var(--accent);
  color: var(--on-accent);
}

.deadline {
  display: grid;
  gap: 10px;
}

.deadline .time {
  width: 150px;
}
</style>
