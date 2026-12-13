<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ChevronDownIcon } from '@heroicons/vue/24/outline'
import BadgePicker from '@/components/BadgePicker.vue'
import AppVersion from '@/components/AppVersion.vue'
import BadgeIcon from '@/components/BadgeIcon.vue'
import Expand from '@/components/Expand.vue'
import ScenePage from '@/components/ScenePage.vue'
import SegmentedControl from '@/components/SegmentedControl.vue'
import { changeLocale, user } from '@/lib/auth'
import { categoryStyle, saveCategoryStyle } from '@/lib/goals'
import { LOCALES, locale, t } from '@/lib/i18n'
import { signOut } from '@/lib/nav'
import { PERIODS } from '@/lib/periods'
import { disablePush, enablePush, loadPush, loaded, publicKey, pushState, refreshPushState, sendTest, subscribed } from '@/lib/push'
import { setTheme, theme } from '@/lib/theme'

const router = useRouter()

/* Default badge per goal category + events: one row open at a time, saved per row. */
const STYLE_CATEGORIES = [...PERIODS, 'event']
const categoryName = (period) => (period === 'event' ? t('events.title') : t(`periods.${period}`))

const openPeriod = ref(null)
const draft = ref({ color: '', icon: '' })
const saving = ref(false)
const error = ref('')

function toggle(period) {
  error.value = ''
  if (openPeriod.value === period) {
    openPeriod.value = null
    return
  }
  openPeriod.value = period
  draft.value = { ...categoryStyle(period) }
}

async function save(period) {
  saving.value = true
  error.value = ''
  try {
    await saveCategoryStyle(period, draft.value)
    openPeriod.value = null
  } catch {
    error.value = t('auth.errorGeneric')
  } finally {
    saving.value = false
  }
}

/* Notifications (lib/push.js): this device's switch; the two daily times are fixed (backend config push.schedule). */
const pushBusy = ref(false)
const pushError = ref('')
const testResult = ref('')
const pushReady = computed(() => ['default', 'granted', 'denied'].includes(pushState.value))

onMounted(() => {
  refreshPushState()
  if (pushReady.value) loadPush(user.value?.id).catch(() => (pushError.value = t('auth.errorGeneric')))
})

async function toggleDevice(e) {
  const on = e.target.checked
  pushBusy.value = true
  pushError.value = ''
  testResult.value = ''
  try {
    if (on) e.target.checked = await enablePush(user.value?.id)
    else await disablePush()
  } catch {
    e.target.checked = subscribed.value
    pushError.value = t('auth.errorGeneric')
  } finally {
    pushBusy.value = false
  }
}

async function test() {
  testResult.value = ''
  try {
    const sent = await sendTest()
    testResult.value = t(sent ? 'settings.notify.testSent' : 'settings.notify.testNone')
  } catch {
    testResult.value = t('auth.errorGeneric')
  }
}

const themes = [
  { value: 'light', label: t('common.themeLight') },
  { value: 'dark', label: t('common.themeDark') },
]
const languages = LOCALES.map((code) => ({ value: code, label: t(`settings.languages.${code}`) }))
</script>

<template>
  <ScenePage :title="$t('settings.title')" :say="$t('buddy.settings')">
    <section class="section">
      <h2 class="section-title">{{ $t('settings.appearance') }}</h2>
      <div class="rows">
        <div class="pref">
          <span>{{ $t('settings.theme') }}</span>
          <SegmentedControl :model-value="theme" :options="themes" :label="$t('settings.theme')" @update:model-value="setTheme" />
        </div>
        <div v-if="LOCALES.length > 1" class="pref">
          <span>{{ $t('common.language') }}</span>
          <SegmentedControl :model-value="locale" :options="languages" :label="$t('common.language')" @update:model-value="changeLocale" />
        </div>
      </div>
    </section>

    <section class="section">
      <h2 class="section-title">{{ $t('settings.notify.title') }}</h2>
      <p v-if="pushState === 'needs-home-screen'" class="empty-state">{{ $t('settings.notify.homeScreen') }}</p>
      <p v-else-if="pushState === 'unsupported'" class="empty-state">{{ $t('settings.notify.unsupported') }}</p>
      <p v-else-if="loaded && !publicKey" class="empty-state">{{ $t('settings.notify.notReady') }}</p>
      <div v-else class="rows">
        <label class="pref">
          <span>{{ $t('settings.notify.device') }}</span>
          <input
            type="checkbox"
            class="switch-input"
            :checked="subscribed"
            :disabled="!loaded || pushBusy || pushState === 'denied'"
            @change="toggleDevice"
          />
        </label>
        <p v-if="pushState === 'denied'" class="hint pad">{{ $t('settings.notify.denied') }}</p>
        <div v-if="subscribed" class="pad">
          <p class="hint">{{ $t('settings.notify.schedule') }}</p>
          <div class="test">
            <button type="button" class="btn btn-ghost" @click="test">{{ $t('settings.notify.test') }}</button>
            <span class="hint" role="status">{{ testResult }}</span>
          </div>
        </div>
      </div>
      <p v-if="pushError" class="note bad" role="alert">{{ pushError }}</p>
    </section>

    <section class="section">
      <div>
        <h2 class="section-title">{{ $t('settings.badges') }}</h2>
        <p class="hint">{{ $t('settings.badgesLead') }}</p>
      </div>
      <ul class="rows">
        <li v-for="period in STYLE_CATEGORIES" :key="period">
          <button type="button" class="menu-row" :aria-expanded="openPeriod === period" @click="toggle(period)">
            <BadgeIcon v-bind="openPeriod === period ? draft : categoryStyle(period)" />
            {{ categoryName(period) }}
            <ChevronDownIcon class="end chevron" :class="{ open: openPeriod === period }" aria-hidden="true" />
          </button>
          <Expand>
            <form v-if="openPeriod === period" class="editor" @submit.prevent="save(period)">
              <BadgePicker v-model:color="draft.color" v-model:icon="draft.icon" />
              <p v-if="error" class="note bad" role="alert">{{ error }}</p>
              <button type="submit" class="btn btn-primary" :disabled="saving">{{ saving ? $t('goal.saving') : $t('goal.save') }}</button>
            </form>
          </Expand>
        </li>
      </ul>
    </section>

    <section class="section">
      <h2 class="section-title">{{ $t('common.account') }}</h2>
      <div class="rows">
        <div class="pref">
          <span class="who"><strong class="clip">{{ user?.name }}</strong><span class="hint clip">{{ user?.email }}</span></span>
          <button type="button" class="btn btn-ghost" @click="signOut(router)">{{ $t('nav.logout') }}</button>
        </div>
      </div>
    </section>
    <AppVersion class="version" />
  </ScenePage>
</template>

<style scoped>
.pref {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  min-height: 64px;
  padding: 8px 16px;
  font-weight: 600;
}

.pref .segmented {
  flex: 0 1 230px;
}

.pad {
  padding: 4px 16px 14px;
}

.test {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
}

.rows .btn-ghost {
  background: var(--soft-2);
}

.chevron {
  transition: transform 0.35s var(--spring);
}

.chevron.open {
  transform: rotate(180deg);
}

.editor {
  display: grid;
  gap: 12px;
  padding: 0 12px 14px;
}

.editor :deep(.picker) {
  background: var(--sheet);
}

.editor .btn {
  justify-self: end;
}

.who {
  display: grid;
  min-width: 0;
}

.who strong {
  font-weight: 700;
}

.version {
  text-align: center;
}
</style>
