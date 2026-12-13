<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CakeIcon, FlagIcon, PlusIcon } from '@heroicons/vue/24/outline'
import EventForm from '@/components/EventForm.vue'
import GoalForm from '@/components/GoalForm.vue'
import LogoMark from '@/components/LogoMark.vue'
import SpeechBubble from '@/components/SpeechBubble.vue'
import { user } from '@/lib/auth'
import { cheer } from '@/lib/buddy'
import { addActions, closeEditor, editor, newEvent, newGoal } from '@/lib/editor'
import { NAV } from '@/lib/nav'
import { syncPush } from '@/lib/push'

/**
 * Frame around every signed-in page: the page (only <main> scrolls), the floating menu with the + button, and the goal and
 * event forms, which live here once (lib/editor.js opens them).
 */
const route = useRoute()
const router = useRouter()

// Session expired underneath us (lib/api.js): back to login. A normal Log out goes to the landing page by itself.
const toLogin = () => router.replace({ name: 'login' })
addEventListener('merkis:signed-out', toLogin)
onBeforeUnmount(() => removeEventListener('merkis:signed-out', toLogin))

// One key for every goal category: switching tabs keeps the Goals page (it swaps its list itself).
const viewKey = computed(() => (route.name === 'goals' ? 'goals' : route.path))
const main = ref(null)
const choosing = ref(false)
watch(viewKey, () => {
  choosing.value = false
  if (main.value) main.value.scrollTop = 0
}, { flush: 'post' })

/* The + button: straight to the form, or a choice where a page adds both. */
const actions = computed(() => addActions.value ?? { goal: () => newGoal({}), event: () => newEvent() })
const both = computed(() => Boolean(actions.value.goal && actions.value.event))
function add() {
  if (both.value) choosing.value = !choosing.value
  else (actions.value.goal ?? actions.value.event)()
}
function choose(kind) {
  choosing.value = false
  actions.value[kind]()
}

// Scrolled down, the character at the top is out of sight: she cheers from above the menu instead.
const peek = ref(null)
watch(cheer, (text) => (peek.value = text && main.value?.scrollTop > 130 ? text : null))

// Once idle, load the other pages' code, so opening one never waits for a download.
onMounted(() => {
  if (user.value) syncPush(user.value.id)
  const idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 600))
  idle(() =>
    router
      .getRoutes()
      .filter((r) => typeof r.components?.default === 'function')
      .forEach((r) => r.components.default().catch(() => {})),
  )
})
</script>

<template>
  <div class="shell" @keydown.esc="choosing = false">
    <main ref="main" class="main">
      <RouterView v-slot="{ Component }">
        <component :is="Component" :key="viewKey" />
      </RouterView>
    </main>

    <Transition name="fade">
      <div v-if="choosing" class="shade" @click="choosing = false" />
    </Transition>

    <div class="dock-area">
      <Transition name="peek">
        <div v-if="peek" class="peek"><LogoMark /><SpeechBubble :text="peek" tail="left" /></div>
      </Transition>

      <Transition name="fan">
        <div v-if="choosing" class="fan">
          <button type="button" class="fan-item" @click="choose('event')"><CakeIcon aria-hidden="true" />{{ $t('events.new') }}</button>
          <button type="button" class="fan-item" @click="choose('goal')"><FlagIcon aria-hidden="true" />{{ $t('goal.new') }}</button>
        </div>
      </Transition>

      <div class="dock">
        <nav class="pill" :aria-label="$t('nav.menu')">
          <RouterLink
            v-for="link in NAV"
            :key="link.name"
            :to="link.to"
            class="item"
            :class="{ active: route.name === link.name }"
            :aria-label="$t(link.label)"
            :aria-current="route.name === link.name ? 'page' : undefined"
          >
            <component :is="link.icon" aria-hidden="true" />
            <span class="label"><span>{{ $t(link.label) }}</span></span>
          </RouterLink>
        </nav>
        <div class="pill">
          <button type="button" class="add" :class="{ open: choosing }" :aria-label="$t('nav.add')" :aria-expanded="both ? choosing : undefined" @click="add">
            <PlusIcon aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>

    <GoalForm :open="editor.kind === 'goal'" @close="closeEditor" />
    <EventForm :open="editor.kind === 'event'" @close="closeEditor" />
  </div>
</template>

<style scoped>
.shell {
  position: relative;
  height: 100vh;
  height: var(--app-h);
  overflow: hidden;
}

.main {
  position: relative; /* keeps visually hidden text inside the scroller */
  height: 100%;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  /* Pulled past the ends: sky above, sheet below. */
  background: linear-gradient(var(--sky-top) 50%, var(--sheet) 50%);
  scrollbar-width: none;
}

.main::-webkit-scrollbar {
  display: none;
}

/* ---------- Floating menu ---------- */
.dock-area {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 40;
  display: grid;
  justify-items: center;
  gap: 12px;
  padding: 44px 14px var(--dock-gap);
  /* The list fades out under the menu. */
  background: linear-gradient(transparent, color-mix(in srgb, var(--sheet) 82%, transparent) 58%, var(--sheet));
  pointer-events: none;
}

.dock-area > * {
  pointer-events: auto;
}

.dock {
  display: flex;
  gap: 8px;
  animation: dock-in 0.6s 0.1s var(--spring) backwards;
}

.pill {
  display: flex;
  gap: 4px;
  padding: 7px;
  border-radius: 999px;
  background: var(--sheet);
  box-shadow: var(--shadow-float);
}

[data-theme='dark'] .pill {
  background: var(--soft-2);
}

.item {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 46px;
  height: 46px;
  padding: 0 11px;
  border-radius: 23px;
  background: var(--soft);
  color: var(--fg);
  font-size: 0.92rem;
  font-weight: 700;
  text-decoration: none;
  transition: background-color 0.25s, color 0.25s, transform 0.25s var(--spring);
}

.item:active {
  transform: scale(0.92);
}

.item svg {
  flex-shrink: 0;
  width: 23px;
  height: 23px;
  stroke-width: 1.8;
}

/* The page you're on opens up to show its name. */
.label {
  display: grid;
  grid-template-columns: 0fr;
  transition: grid-template-columns 0.35s var(--ease);
}

.label > span {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
}

.active {
  background: var(--accent);
  color: var(--on-accent);
}

.active .label {
  grid-template-columns: 1fr;
}

.active .label > span {
  padding-left: 7px;
}

.add {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--accent);
  color: var(--on-accent);
  transition: transform 0.4s var(--spring), background-color 0.2s, color 0.2s;
}

.add:active {
  transform: scale(0.9);
}

.add.open {
  background: var(--soft);
  color: var(--fg);
  transform: rotate(135deg);
}

.add svg {
  width: 25px;
  height: 25px;
  stroke-width: 2.2;
}

/* ---------- New goal / New event ---------- */
.shade {
  position: absolute;
  inset: 0;
  z-index: 39;
  background: var(--backdrop);
}

.fan {
  display: grid;
  gap: 10px;
  justify-items: end;
  width: min(340px, 100%);
}

.fan-item {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 54px;
  padding: 0 22px 0 18px;
  border: 0;
  border-radius: 27px;
  background: var(--sheet);
  box-shadow: var(--shadow-float);
  color: var(--fg);
  font-size: 1.02rem;
  font-weight: 700;
}

.fan-item svg {
  width: 23px;
  height: 23px;
  color: var(--accent-text);
}

.fan-item:active {
  background: var(--soft);
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.fan-enter-active .fan-item {
  animation: fan-in 0.38s var(--spring) backwards;
}

.fan-enter-active .fan-item:first-child {
  animation-delay: 0.06s;
}

.fan-enter-active {
  transition: opacity 0.4s;
}

.fan-leave-active {
  transition: opacity 0.12s;
}

.fan-leave-to {
  opacity: 0;
}

/* ---------- The cheer above the menu ---------- */
.peek {
  display: flex;
  align-items: flex-end;
  gap: 16px;
  width: min(340px, 100%);
  font-size: 64px;
}

.peek .mark {
  flex-shrink: 0;
  box-shadow: 0 0 0 4px var(--sheet), var(--shadow-float);
}

.peek-enter-active {
  animation: fan-in 0.45s var(--spring);
}

.peek-leave-active {
  transition: opacity 0.2s, transform 0.2s ease-in;
}

.peek-leave-to {
  opacity: 0;
  transform: translateY(24px);
}

@keyframes fan-in {
  from {
    opacity: 0;
    transform: translateY(34px) scale(0.8);
  }
}

@keyframes dock-in {
  from {
    transform: translateY(140%);
  }
}

@media (hover: hover) {
  .item:not(.active):hover {
    background: var(--soft-2);
  }
}

@media (max-width: 380px) {
  .pill {
    padding: 6px;
  }

  .item {
    min-width: 42px;
    padding: 0 9px;
  }
}

/* Wide screens have room for every name. */
@media (min-width: 860px) {
  .label {
    grid-template-columns: 1fr;
  }

  .label > span {
    padding-left: 7px;
  }

  .item {
    padding: 0 16px;
  }
}
</style>
