import { nextTick, ref } from 'vue'

/*
 * The loading screen is in index.html (#boot: blurred meadow + spinner), so it shows before any script has loaded. The first
 * page mounts underneath when it's ready (`started`, App.vue), then the blur clears.
 */
export const started = ref(false)

const MIN_MS = 450 // on a fast start: long enough not to flicker

/** `ready` settles when the first page (code + data) can be shown. */
export async function endBoot(ready) {
  await Promise.resolve(ready).catch(() => {})
  await new Promise((resolve) => setTimeout(resolve, Math.max(0, MIN_MS - performance.now())))

  started.value = true
  await nextTick()
  // Let the page paint once underneath first.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const boot = document.getElementById('boot')
      boot.classList.add('out')
      setTimeout(() => {
        boot.remove()
        document.documentElement.classList.remove('booting')
      }, 650)
    }),
  )
}
