import { ref } from 'vue'

// index.html sets data-theme before first paint; this keeps Vue in sync with it.
export const theme = ref(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark')

export function setTheme(next) {
  if (next === theme.value) return
  const root = document.documentElement
  // Transitions off for the switch, so every colour on the page changes in the same frame.
  root.classList.add('theme-switch')
  root.dataset.theme = theme.value = next
  syncThemeColor()
  getComputedStyle(root).getPropertyValue('--fg') // apply the new colours before transitions come back
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switch')))
  try {
    localStorage.setItem('merkis-theme', next)
  } catch {
    // Storage can be unavailable (private mode); the toggle still works.
  }
}

export const toggleTheme = () => setTheme(theme.value === 'dark' ? 'light' : 'dark')

/** Browser chrome (mobile address bar) takes the colour of the sky. */
export function syncThemeColor() {
  const sky = getComputedStyle(document.documentElement).getPropertyValue('--sky-top').trim()
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', sky)
}
