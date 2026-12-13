<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AnimatedList from '@/components/AnimatedList.vue'
import DateArrows from '@/components/DateArrows.vue'
import Fold from '@/components/Fold.vue'
import GoalItem from '@/components/GoalItem.vue'
import HoldHint from '@/components/HoldHint.vue'
import ProgressMeter from '@/components/ProgressMeter.vue'
import ScenePage from '@/components/ScenePage.vue'
import SegmentedControl from '@/components/SegmentedControl.vue'
import { newGoal, useAdd } from '@/lib/editor'
import { loadRange, occurrencesBetween, refreshTick } from '@/lib/goals'
import { t } from '@/lib/i18n'
import { PERIODS, PERIOD_TO_ROUTE, ROUTE_TO_PERIOD, addDays, parseISO, periodEnd, periodLabel, periodStart, shiftPeriod, toISO } from '@/lib/periods'
import { todayISO } from '@/lib/timeLeft'

// Goals: category tabs on top, then one category (daily/weekly/monthly/yearly/custom) for one period at a time.
const route = useRoute()
const router = useRouter()

// Every category shares this page (AppShell keys it 'goals'), so the tabs stay while the list swaps.
// Follow the route only while it's a goals route: when leaving, the route already points at the next
// page for a moment — reading it blindly would flash "periods.undefined".
const period = ref(ROUTE_TO_PERIOD[route.params.period])
watch(
  () => route.params.period,
  (p) => route.name === 'goals' && ROUTE_TO_PERIOD[p] && (period.value = ROUTE_TO_PERIOD[p]),
)
const tabs = PERIODS.map((p) => ({ value: p, label: t(`periods.short.${p}`) }))
const choose = (p) => router.replace({ name: 'goals', params: { period: PERIOD_TO_ROUTE[p] } })
const isCustom = computed(() => period.value === 'custom')
const dateParam = ref(route.query.date)
watch(
  () => route.query.date,
  (date) => route.name === 'goals' && (dateParam.value = date),
)

// Custom periods have no fixed length to page through: show the past year and what's ahead.
const start = computed(() =>
  isCustom.value ? addDays(parseISO(todayISO.value), -365) : periodStart(period.value, dateParam.value || todayISO.value),
)
const end = computed(() => (isCustom.value ? addDays(parseISO(todayISO.value), 3 * 365) : periodEnd(period.value, start.value)))
const isCurrent = computed(() => toISO(start.value) === toISO(periodStart(period.value, todayISO.value)))

watch([start, end, refreshTick], ([from, to]) => loadRange(from, to).catch(() => {}), { immediate: true })

const occurrences = computed(() => occurrencesBetween(start.value, end.value, period.value))
const open = computed(() => occurrences.value.filter((o) => !o.done))
const done = computed(() => occurrences.value.filter((o) => o.done))

function go(n) {
  router.replace({ query: { date: toISO(shiftPeriod(period.value, start.value, n)) } })
}

const goCurrent = () => router.replace({ query: {} })

useAdd({
  goal: () => newGoal({ period: period.value, date: isCustom.value || isCurrent.value ? todayISO.value : toISO(start.value) }),
})

const say = computed(() => {
  if (!occurrences.value.length) return t('buddy.goalsEmpty')
  return open.value.length ? t(`buddy.goals.${period.value}`) : t('buddy.goalsDone')
})
</script>

<template>
  <ScenePage :title="$t('nav.goals')" :say="say">
    <SegmentedControl :model-value="period" :options="tabs" :label="$t('nav.goals')" @update:model-value="choose" />

    <!-- Which day / week / month / year, and how much of it is done. -->
    <header v-if="!isCustom || occurrences.length" class="period">
      <div v-if="!isCustom" class="nav">
        <h2>{{ isCurrent ? $t(`periods.this.${period}`) : periodLabel(period, start) }}</h2>
        <button v-if="!isCurrent" type="button" class="btn btn-ghost now" @click="goCurrent">{{ $t(`periods.this.${period}`) }}</button>
        <DateArrows @go="go" />
      </div>
      <p v-if="!isCustom && isCurrent" class="hint date">{{ periodLabel(period, start) }}</p>
      <ProgressMeter v-if="occurrences.length" :done="done.length" :total="occurrences.length" />
    </header>
    <HoldHint v-if="occurrences.length" />

    <p v-if="!occurrences.length" class="empty-state">{{ $t('goal.empty') }}</p>

    <AnimatedList v-if="open.length" :key="`${period}${toISO(start)}`">
      <GoalItem v-for="occ in open" :key="occ.key" :occurrence="occ" />
    </AnimatedList>

    <Fold v-if="done.length" open :title="$t('goal.completed')" :count="done.length">
      <AnimatedList :key="`${period}${toISO(start)}`">
        <GoalItem v-for="occ in done" :key="occ.key" :occurrence="occ" />
      </AnimatedList>
    </Fold>
  </ScenePage>
</template>

<style scoped>
.period {
  display: grid;
  gap: 8px;
}

.nav {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
}

h2 {
  flex: 1;
  margin: 0;
  font-size: 1.5rem;
  font-weight: 800;
  line-height: 1.2;
  letter-spacing: -0.015em;
}

h2::first-letter,
.date::first-letter {
  text-transform: uppercase;
}

.date {
  margin: -10px 0 4px;
  font-weight: 600;
}

.now {
  padding: 0 14px;
}
</style>
