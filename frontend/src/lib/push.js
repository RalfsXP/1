import { ref } from 'vue'
import api from './api'

/*
 * Web Push (v1.9): "Good morning" at 09:00 and an evening check-in at 21:00, Latvian time. The service worker
 * (public/sw.js) shows them; the backend sends them (App\Support\Reminders, ticked every minute by Supabase pg_cron).
 *
 * iPhone: push exists only in the Home Screen app (iOS 16.4+); in a Safari tab PushManager is missing,
 * so the state is 'needs-home-screen'. The permission prompt must come straight from a tap (enablePush).
 */

const OWNER_KEY = 'merkis-push-user' // which account turned notifications on, on this device

const hasPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const standalone = () =>
  document.documentElement.classList.contains('standalone') ||
  matchMedia('(display-mode: standalone)').matches ||
  navigator.standalone === true

function currentState() {
  if (isIOS() && !standalone()) return 'needs-home-screen'
  if (!hasPush()) return 'unsupported'
  return Notification.permission // 'default' | 'granted' | 'denied'
}

/** 'unsupported' | 'needs-home-screen' | 'default' | 'granted' | 'denied' */
export const pushState = ref(currentState())
/** This device is subscribed for the signed-in account. */
export const subscribed = ref(false)
/** VAPID public key; null = the server has no keys yet (feature off). */
export const publicKey = ref(null)
export const loaded = ref(false)

/** Re-read on Settings open: the user may have changed the permission in the phone's settings meanwhile. */
export function refreshPushState() {
  pushState.value = currentState()
}

/** Called once from main.js. */
export function registerWorker() {
  if (!('serviceWorker' in navigator)) return
  navigator.serviceWorker.register('/sw.js').catch(() => {})
}

async function currentSubscription() {
  if (!hasPush()) return null
  const reg = await navigator.serviceWorker.getRegistration()
  return (await reg?.pushManager.getSubscription()) ?? null
}

const postSubscription = (sub) => api.post('/push/subscriptions', sub.toJSON())

/** Settings opens: server config + whether this device is subscribed. */
export async function loadPush(userId) {
  pushState.value = currentState()
  const { data } = await api.get('/push/config')
  publicKey.value = data.public_key
  const sub = await currentSubscription()
  subscribed.value = Boolean(sub) && localStorage.getItem(OWNER_KEY) === String(userId)
  loaded.value = true
}

/**
 * App start (AppShell): refresh this device's subscription on the server (the browser may have renewed it). A subscription left behind by another account on this device is dropped instead.
 */
export async function syncPush(userId) {
  try {
    if (currentState() !== 'granted') return
    const sub = await currentSubscription()
    if (!sub) return
    if (localStorage.getItem(OWNER_KEY) === String(userId)) await postSubscription(sub)
    else {
      await sub.unsubscribe()
      localStorage.removeItem(OWNER_KEY)
    }
  } catch {
    // Offline or blocked: try again next start.
  }
}

function keyBytes(base64url) {
  const base64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
}

/** The switch was turned on. Must run from the tap itself: the prompt comes first, before any await. */
export async function enablePush(userId) {
  const permission = await Notification.requestPermission()
  pushState.value = currentState()
  if (permission !== 'granted') return false

  const reg = await navigator.serviceWorker.ready
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey.value) }))
  await postSubscription(sub)
  localStorage.setItem(OWNER_KEY, String(userId))
  subscribed.value = true
  return true
}

/** Switch off, and on log out: forget this device on the server and in the browser. */
export async function disablePush() {
  const sub = await currentSubscription().catch(() => null)
  if (sub) {
    await api.delete('/push/subscriptions', { data: { endpoint: sub.endpoint } }).catch(() => {})
    await sub.unsubscribe().catch(() => {})
  }
  localStorage.removeItem(OWNER_KEY)
  subscribed.value = false
}

/** "Send a test": how many devices got it. */
export async function sendTest() {
  const { data } = await api.post('/push/test')
  return data.sent
}
