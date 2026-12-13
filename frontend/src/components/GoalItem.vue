<script setup>
import { computed } from 'vue'
import { ArrowPathIcon } from '@heroicons/vue/20/solid'
import PriorityFlag from '@/components/PriorityFlag.vue'
import TickBox from '@/components/TickBox.vue'
import { editGoal } from '@/lib/editor'
import { badgeFor, justTicked, toggleDone } from '@/lib/goals'
import { GOAL_ICONS } from '@/lib/icons'
import { touchUI } from '@/lib/input'
import { rangeLabel } from '@/lib/periods'
import { usePress } from '@/lib/press'
import { completionInfo, now, timeLeft } from '@/lib/timeLeft'

/*
 * One goal occurrence as a ticket in its badge colour: check, title, and a stub with the time left.
 * Desktop: the check ticks it, clicking the rest edits. Touch: a tap anywhere ticks it, holding it edits.
 */
const props = defineProps({ occurrence: { type: Object, required: true } })

const toggle = () => toggleDone(props.occurrence)
const edit = () => editGoal(props.occurrence)
const press = usePress({ onTap: toggle, onHold: edit })
const onCheck = (e) => (touchUI.value ? press.click(e) : toggle())
const onBody = (e) => (touchUI.value ? press.click(e) : edit())

const goal = computed(() => props.occurrence.goal)
const badge = computed(() => badgeFor(goal.value))
const left = computed(() => (props.occurrence.done ? null : timeLeft(props.occurrence.deadline, now.value)))
const finished = computed(() => (props.occurrence.done ? completionInfo(props.occurrence) : null))
const fresh = computed(() => props.occurrence.done && justTicked(props.occurrence.key))
</script>

<template>
  <li>
    <div
      class="ticket"
      :class="{ done: occurrence.done, fresh, pressing: press.pressing.value }"
      :style="{ '--c': badge.color }"
      @pointerdown="touchUI && press.down($event)"
      @pointermove="press.move"
      @pointerup="press.up"
      @pointercancel="press.up"
      @contextmenu="touchUI && $event.preventDefault()"
    >
      <button type="button" class="check" :aria-pressed="occurrence.done" :aria-label="$t('goal.toggle', { title: goal.title })" @click="onCheck">
        <TickBox :on="occurrence.done" :fresh="fresh" />
      </button>

      <button type="button" class="body" @click="onBody">
        <span class="title">{{ goal.title }}</span>
        <span v-if="touchUI" class="visually-hidden">{{ $t('goal.holdHint') }}</span>
        <span v-if="finished || goal.priority !== 'low' || goal.repeats || goal.period === 'custom'" class="meta">
          <span v-if="goal.priority !== 'low' && !finished" class="tag"><PriorityFlag :priority="goal.priority" decorative />{{ $t(`priority.${goal.priority}`) }}</span>
          <span v-if="finished">{{ finished.text }}</span>
          <span v-else-if="goal.period === 'custom'">{{ rangeLabel(occurrence.start, occurrence.end) }}</span>
          <ArrowPathIcon v-if="goal.repeats" class="repeat" role="img" aria-hidden="false" :aria-label="$t('goal.repeats')" />
        </span>
      </button>

      <span class="ticket-stub">
        <component :is="GOAL_ICONS[badge.icon] ?? GOAL_ICONS.flag" v-if="finished" class="icon" aria-hidden="true" />
        <template v-else>
          <strong class="num">{{ left.value }}</strong>
          <span>{{ left.unit }}</span>
          <span v-if="left.overdue" class="late">{{ $t('goal.late') }}</span>
          <span v-else class="visually-hidden">{{ left.text }}</span>
        </template>
      </span>
    </div>
  </li>
</template>

<style scoped>
.ticket {
  transition: transform 0.3s var(--spring), background-color 0.25s, color 0.25s;
}

.pressing {
  transform: scale(0.965);
}

.fresh {
  animation: stamped 0.5s var(--ease);
}

.check {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 54px;
  padding: 0;
  border: 0;
  background: none;
}

.body {
  display: grid;
  flex: 1;
  gap: 4px;
  align-content: center;
  min-width: 0;
  padding: 12px 12px 12px 0;
  border: 0;
  background: none;
  font: inherit;
  text-align: left;
}

.title {
  font-size: 1.03rem;
  font-weight: 700;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 7px;
  font-size: 0.83rem;
  font-weight: 600;
}

/* White label on the ticket. */
.tag,
.late {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px 2px 6px;
  border-radius: 999px;
  background: #ffffff;
  color: #212a1b;
  font-size: 0.76rem;
  font-weight: 700;
}

.tag :deep(.flag) {
  width: 13px;
  height: 13px;
}

.late {
  margin-top: 3px;
  padding: 1px 8px;
  color: #a8341f;
}

.repeat {
  width: 14px;
  height: 14px;
}

.icon {
  width: 24px;
  height: 24px;
}

/* Used tickets lose their colour. */
.done {
  min-height: 62px;
  background: var(--soft);
  color: var(--muted);
}

.done .title {
  font-weight: 600;
  text-decoration: line-through;
  text-decoration-thickness: 1.5px;
}

.done .ticket-stub {
  border-left-color: var(--line-strong);
  color: color-mix(in srgb, var(--c) 70%, var(--fg));
}

@keyframes stamped {
  30% {
    transform: scale(1.03) rotate(-1.2deg);
  }
  65% {
    transform: scale(0.985) rotate(0.6deg);
  }
}

@media (hover: hover) {
  .ticket:hover {
    transform: translateY(-2px);
  }
}
</style>
