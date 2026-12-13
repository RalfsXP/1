import { createRouter, createWebHistory } from 'vue-router'
import { fetchUser } from './lib/auth'
import { prime } from './lib/prime'
import LandingView from './views/LandingView.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', alias: '/welcome', name: 'landing', component: LandingView },
    // Same view key for both: the page stays mounted and only the form swaps.
    { path: '/login', name: 'login', component: () => import('./views/AuthView.vue'), meta: { mode: 'login', guestOnly: true, viewKey: 'auth' } },
    { path: '/register', name: 'register', component: () => import('./views/AuthView.vue'), meta: { mode: 'register', guestOnly: true, viewKey: 'auth' } },
    {
      // One shared shell (viewKey keeps it mounted between pages).
      path: '/home',
      component: () => import('./components/AppShell.vue'),
      meta: { requiresAuth: true, viewKey: 'app' },
      children: [
        { path: '', name: 'home', component: () => import('./views/DashboardView.vue') },
        { path: '/calendar', name: 'calendar', component: () => import('./views/CalendarView.vue') },
        { path: '/events', name: 'events', component: () => import('./views/EventsView.vue') },
        { path: '/goals/:period(daily|weekly|monthly|yearly|custom)', name: 'goals', component: () => import('./views/GoalsView.vue') },
        { path: '/settings', name: 'settings', component: () => import('./views/SettingsView.vue') },
      ],
    },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

router.beforeEach(async (to) => {
  if (!to.meta.requiresAuth && !to.meta.guestOnly) return true

  let current = null
  try {
    current = await fetchUser()
  } catch {
    // API unreachable: treat as signed out rather than blocking navigation.
  }

  // Signed out (the Home Screen app always opens /home): the welcome page, with Log in and Sign up.
  if (to.meta.requiresAuth && !current) return { name: 'landing' }
  if (to.meta.guestOnly && current) return { name: 'home' }
  // First planner page: wait for its data, so it shows complete.
  if (to.meta.requiresAuth) await prime(current.id)
  return true
})

// iOS scrolls the whole page to show a focused field (login keyboard) and leaves it there; every page starts from the top.
router.afterEach(() => {
  if (window.scrollY) window.scrollTo(0, 0)
})

export default router
