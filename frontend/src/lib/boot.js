import { nextTick, ref } from 'vue'

/*
 * The opening animation is in index.html (#boot), so it runs before any script has loaded. The first page is put on screen
 * only when it's over (`started`, App.vue), so the page's own entrance plays in view and not behind it.
 */
export const started = ref(false)

const SHOW_MS = 1800 // she pops up, waves, the name lands
const IMAGE_WAIT_MS = 1500 // slow network: how long a ready app still waits for her picture
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** `ready` settles when the first page (code + data) can be shown. A tap skips the rest of the animation. */
export async function endBoot(ready) {
  const boot = document.getElementById('boot')
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const skipped = new Promise((resolve) => boot.addEventListener('pointerdown', resolve, { once: true }))

  await Promise.resolve(ready).catch(() => {})
  await Promise.race([
    skipped,
    Promise.race([window.bootPlaying, wait(IMAGE_WAIT_MS)]).then((at) =>
      wait(Math.max(0, (at ?? 0) + (calm ? 300 : SHOW_MS) - performance.now())),
    ),
  ])

  started.value = true
  await nextTick()
  // Let the page paint once underneath before the curtain goes.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      boot.classList.add('out')
      setTimeout(() => boot.remove(), 600)
    }),
  )
}
