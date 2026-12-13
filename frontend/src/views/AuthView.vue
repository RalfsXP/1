<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { ChevronLeftIcon, EyeIcon, EyeSlashIcon } from '@heroicons/vue/24/outline'
import LanguageSwitch from '@/components/LanguageSwitch.vue'
import AuthField from '@/components/AuthField.vue'
import BuddyFigure from '@/components/BuddyFigure.vue'
import MeadowScene from '@/components/MeadowScene.vue'
import SpeechBubble from '@/components/SpeechBubble.vue'
import ThemeToggle from '@/components/ThemeToggle.vue'
import { login, register } from '@/lib/auth'
import { t } from '@/lib/i18n'

// /login and /register share this view (same viewKey): the page stays put and only the form swaps.
const route = useRoute()
const router = useRouter()

const isRegister = computed(() => route.meta.mode === 'register')

// Shared between both forms so a typed email survives switching modes.
const form = reactive({ name: '', email: '', password: '', passwordConfirmation: '' })
const showPassword = ref(false)
const submitting = ref(false)
const errors = ref({})
const formError = ref('')

watch(isRegister, () => {
  errors.value = {}
  formError.value = ''
})

// Password strength (sign up only): 0–5 points, recomputed on every keystroke.
const strength = computed(() => {
  const pw = form.password
  if (!pw) return 0
  // Under 8 characters is always weak (and rejected by the server).
  if (pw.length < 8) return 1
  let score = 1
  if (pw.length >= 12) score++
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++
  if (/\d/.test(pw)) score++
  if (/[^A-Za-z0-9]/.test(pw)) score++
  return score
})
const strengthLabel = computed(() => t('auth.strengthLevels')[strength.value])

// What the character says: hello, then how it's going.
const say = computed(() => {
  if (submitting.value) return t('buddy.signingIn')
  if (formError.value || Object.keys(errors.value).length) return t('buddy.tryAgain')
  return t(isRegister.value ? 'buddy.register' : 'buddy.login')
})

async function submit() {
  if (submitting.value) return
  submitting.value = true
  errors.value = {}
  formError.value = ''

  try {
    if (isRegister.value) await register(form)
    else await login(form)
  } catch (e) {
    if (e.response?.status === 422) {
      errors.value = Object.fromEntries(
        Object.entries(e.response.data.errors ?? {}).map(([field, messages]) => [field, messages[0]]),
      )
    } else if (e.response?.status === 429) {
      formError.value = t('auth.errorThrottle')
    } else {
      formError.value = t('auth.errorGeneric')
    }
    submitting.value = false
    return
  }

  // The button keeps its busy state until the Overview is ready (router waits for its data).
  try {
    await router.push({ name: 'home' })
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <main class="auth" :class="{ register: isRegister }">
    <MeadowScene class="scene">
      <div class="stand"><span class="halo" /><BuddyFigure :pose="isRegister ? 'smile' : 'wave'" /></div>
      <template #over>
        <header class="top">
          <RouterLink to="/" class="icon-btn on-sky" :aria-label="$t('auth.back')"><ChevronLeftIcon aria-hidden="true" /></RouterLink>
          <div class="controls"><LanguageSwitch /><ThemeToggle class="on-sky" /></div>
        </header>
        <div class="says"><SpeechBubble :text="say" /></div>
      </template>
    </MeadowScene>

    <div class="sheet">
      <form :key="isRegister ? 'register' : 'login'" class="form" novalidate @submit.prevent="submit">
        <h1>{{ isRegister ? $t('auth.registerTitle') : $t('auth.submitLogin') }}</h1>

        <p v-if="formError" class="note bad" role="alert">{{ formError }}</p>

        <AuthField v-if="isRegister" id="name" v-model.trim="form.name" :label="$t('auth.name')" :error="errors.name" type="text" autocomplete="name" />
        <AuthField id="email" v-model.trim="form.email" :label="$t('auth.email')" :error="errors.email" type="email" autocomplete="email" inputmode="email" />
        <AuthField
          id="password"
          v-model="form.password"
          :label="$t('auth.password')"
          :error="errors.password"
          :type="showPassword ? 'text' : 'password'"
          :autocomplete="isRegister ? 'new-password' : 'current-password'"
        >
          <button
            type="button"
            class="icon-btn show"
            :aria-label="showPassword ? $t('auth.hidePassword') : $t('auth.showPassword')"
            :aria-pressed="showPassword"
            @click="showPassword = !showPassword"
          >
            <component :is="showPassword ? EyeSlashIcon : EyeIcon" aria-hidden="true" />
          </button>
          <template v-if="isRegister" #below>
            <div
              class="strength"
              role="meter"
              :aria-label="$t('auth.strengthAria')"
              aria-valuemin="0"
              aria-valuemax="5"
              :aria-valuenow="strength"
              :aria-valuetext="strengthLabel"
            >
              <i v-for="n in 5" :key="n" :class="{ on: n <= strength }" />
              <span>{{ form.password ? strengthLabel : $t('auth.strength') }}</span>
            </div>
          </template>
        </AuthField>
        <AuthField
          v-if="isRegister"
          id="password-confirmation"
          v-model="form.passwordConfirmation"
          :label="$t('auth.confirmPassword')"
          :type="showPassword ? 'text' : 'password'"
          autocomplete="new-password"
        />

        <button type="submit" class="btn btn-primary btn-lg" :disabled="submitting">
          {{
            submitting
              ? isRegister ? $t('auth.submittingRegister') : $t('auth.submittingLogin')
              : isRegister ? $t('auth.submitRegister') : $t('auth.submitLogin')
          }}
        </button>

        <p class="switch">
          {{ isRegister ? $t('auth.haveAccount') : $t('auth.noAccount') }}
          <RouterLink class="link" :to="{ name: isRegister ? 'login' : 'register' }">
            {{ isRegister ? $t('auth.switchToLogin') : $t('auth.switchToRegister') }}
          </RouterLink>
        </p>
      </form>
    </div>
  </main>
</template>

<style scoped>
.auth {
  --scene: calc(var(--top-inset) + 282px);
  --figure: 250px;
  display: flex;
  flex-direction: column;
  min-height: var(--app-h);
}

/* More fields: less landscape. */
.auth.register {
  --scene: calc(var(--top-inset) + 214px);
  --figure: 186px;
}

.auth > .scene {
  flex-shrink: 0;
  height: var(--scene);
  transition: height 0.45s var(--ease);
}

.top {
  position: absolute;
  top: calc(var(--top-inset) + 10px);
  right: 16px;
  left: 16px;
  display: flex;
  gap: 8px;
}

.controls {
  display: flex;
  gap: 8px;
}

.stand {
  position: absolute;
  right: 4px;
  bottom: 26px;
  width: var(--figure);
  transition: width 0.45s var(--ease);
}

.halo {
  position: absolute;
  inset: -14% -16% 0;
  background: radial-gradient(closest-side, var(--glow), transparent);
}

.stand > .buddy {
  position: relative;
}

.says {
  position: absolute;
  top: calc(var(--top-inset) + 66px);
  left: 18px;
  width: calc(100% - var(--figure) * 0.72 - 30px);
}

.sheet {
  position: relative;
  z-index: 1;
  flex: 1;
  margin-top: -32px;
  padding: 26px 20px max(28px, calc(env(safe-area-inset-bottom) + 10px));
  border-radius: 34px 34px 0 0;
  background: var(--sheet);
  animation: lift 0.55s var(--sheet-ease) backwards;
}

.form {
  gap: 16px;
  width: min(420px, 100%);
  margin: 0 auto;
  animation: rise 0.45s var(--ease) backwards;
}

h1 {
  margin: 0;
  font-size: 1.7rem;
  font-weight: 800;
  letter-spacing: -0.015em;
}

.form :deep(#password) {
  padding-right: 56px;
}

.show {
  position: absolute;
  top: 4px;
  right: 4px;
  background: none;
}

.btn-lg {
  margin-top: 4px;
}

/* Five steps that fill up as the password gets stronger. */
.strength {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 0 4px;
  color: var(--muted);
  font-size: 0.87rem;
  font-weight: 600;
}

.strength i {
  flex: 1;
  height: 8px;
  border-radius: 4px;
  background: var(--soft-2);
  transition: background-color 0.25s;
}

.strength i.on {
  background: var(--accent);
}

.strength span {
  min-width: 64px;
  text-align: right;
}

.switch {
  margin: 0;
  color: var(--muted);
  font-weight: 600;
  text-align: center;
}

@keyframes lift {
  from {
    transform: translateY(80px);
  }
}

/* Wide screens: the meadow on the left, the form on the right. */
@media (min-width: 900px) {
  .auth,
  .auth.register {
    --scene: var(--app-h);
    --figure: min(40vw, 520px, calc(var(--app-h) * 0.66));
    display: grid;
    grid-template-columns: 1.15fr 1fr;
  }

  .auth > .scene {
    position: sticky;
    top: 0;
  }

  .stand {
    right: 50%;
    bottom: 34px;
    transform: translateX(54%);
  }

  .says {
    top: auto;
    bottom: calc(34px + var(--figure) * 0.86);
    left: 8%;
    width: max-content;
    max-width: 34%;
  }

  .top {
    top: 24px;
    right: 24px;
    left: 24px;
  }

  .sheet {
    display: grid;
    align-content: center;
    margin: 0 0 0 -40px;
    padding: 40px;
    border-radius: 44px 0 0 44px;
    animation: none;
  }
}
</style>
