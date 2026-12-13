import { watch } from 'vue'
import { now } from './timeLeft'

/**
 * The scenery behind every page header follows the clock: dawn 5–9, day 9–17, dusk 17–21, night 21–5.
 * index.html sets data-scene before first paint (same hours — keep in sync); this moves it on while the app
 * stays open. main.css maps each scene to its photo and scrim colour.
 */
export const sceneAt = (hour) => (hour < 5 || hour >= 21 ? 'night' : hour < 9 ? 'dawn' : hour < 17 ? 'day' : 'dusk')

export function followClock() {
  watch(
    () => sceneAt(new Date(now.value).getHours()),
    (scene) => (document.documentElement.dataset.scene = scene),
  )
}
