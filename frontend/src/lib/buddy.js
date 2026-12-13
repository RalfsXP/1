import { ref, watch } from 'vue'
import { tickCount } from './goals'
import { t } from './i18n'

/** What the character says right after a goal is ticked off; null the rest of the time. */
export const cheer = ref(null)

const CHEER_MS = 2600
let timer = null
let last = -1

watch(tickCount, () => {
  const lines = t('buddy.cheers')
  // Never the same line twice in a row.
  last = (last + 1 + Math.floor(Math.random() * (lines.length - 1))) % lines.length
  cheer.value = lines[last]
  clearTimeout(timer)
  timer = setTimeout(() => (cheer.value = null), CHEER_MS)
})

/** "Good morning, Anna!" by the hour. */
export function hello(name, at = new Date()) {
  const h = at.getHours()
  const line = t('buddy.hello')[h >= 5 && h < 11 ? 0 : h >= 18 || h < 5 ? 2 : 1]
  // No name: drop the ", {name}" part.
  return name ? line.replace('{name}', name) : line.replace(', {name}', '')
}
