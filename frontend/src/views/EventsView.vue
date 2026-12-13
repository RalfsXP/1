<script setup>
import { computed, ref } from 'vue'
import AnimatedList from '@/components/AnimatedList.vue'
import EventItem from '@/components/EventItem.vue'
import Fold from '@/components/Fold.vue'
import ScenePage from '@/components/ScenePage.vue'
import { newEvent, useAdd } from '@/lib/editor'
import { compareOccurrences, countdown, events, loadEvents, nextOccurrence } from '@/lib/events'
import { t } from '@/lib/i18n'
import { parseISO } from '@/lib/periods'
import { todayISO } from '@/lib/timeLeft'

/*
 * Events by their next occurrence, soonest first, under a heading per month.
 * One-off events that have passed sit in a collapsed "Past" group, newest first.
 */
const loaded = ref(events.value.length > 0)
const failed = ref(false)
loadEvents()
  .catch(() => (failed.value = true))
  .finally(() => (loaded.value = true))

const all = computed(() =>
  events.value.map((event) => {
    const next = nextOccurrence(event, todayISO.value)
    return { key: event.id, event, date: next ?? event.date, past: !next }
  }),
)
const past = computed(() => all.value.filter((o) => o.past).sort((a, b) => b.date.localeCompare(a.date)))

const months = computed(() => {
  const groups = []
  for (const occ of all.value.filter((o) => !o.past).sort(compareOccurrences)) {
    const key = occ.date.slice(0, 7)
    if (groups.at(-1)?.key !== key) {
      const name = t('common.months')[parseISO(occ.date).getMonth()]
      const year = key.slice(0, 4)
      groups.push({ key, title: year === todayISO.value.slice(0, 4) ? name : `${name} ${year}`, items: [] })
    }
    groups.at(-1).items.push(occ)
  }
  return groups
})

useAdd({ event: () => newEvent() })

const say = computed(() => {
  const next = months.value[0]?.items[0]
  if (!next) return t('buddy.eventsEmpty')
  const title = next.event.title.length > 30 ? `${next.event.title.slice(0, 28).trim()}…` : next.event.title
  return t('buddy.events', { title, when: countdown(next.date, todayISO.value) })
})
</script>

<template>
  <ScenePage :title="$t('events.title')" :say="say">
    <p v-if="failed && !all.length" class="note bad" role="alert">{{ $t('auth.errorGeneric') }}</p>
    <p v-else-if="loaded && !all.length" class="empty-state">{{ $t('events.empty') }}</p>

    <section v-for="m in months" :key="m.key" class="section">
      <h2 class="section-title">{{ m.title }}</h2>
      <AnimatedList>
        <EventItem v-for="occ in m.items" :key="occ.key" :occurrence="occ" />
      </AnimatedList>
    </section>

    <Fold v-if="past.length" :title="$t('events.past')" :count="past.length">
      <AnimatedList>
        <EventItem v-for="occ in past" :key="occ.key" :occurrence="occ" />
      </AnimatedList>
    </Fold>
  </ScenePage>
</template>
