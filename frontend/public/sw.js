/*
 * Mērķis service worker — notifications only (v1.9).
 * No fetch handler and no caching on purpose: a new deploy can never get stuck behind a stale cache.
 * Payload from the backend (App\Support\Reminders::payload): { title, body, url, tag }.
 */

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data ? event.data.text() : '' }
  }

  event.waitUntil(
    self.registration.showNotification(data.title || 'Notification', {
      body: data.body || '',
      tag: data.tag || undefined,
      icon: '/icon-192.png?v=9',
      data: { url: data.url || '/home' },
    }),
  )
})

// Tap on a notification: bring the open app forward and let its router go to the page
// (main.js listens for 'merkis:open'); with no window open, start the app on that page.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url || '/home', self.location.origin)

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const open = windows.find((c) => new URL(c.url).origin === url.origin)
      if (open) {
        await open.focus()
        open.postMessage({ type: 'merkis:open', url: url.pathname + url.search })
        return
      }
      await self.clients.openWindow(url.href)
    })(),
  )
})
