import { CakeIcon, CalendarDaysIcon, FlagIcon, HomeIcon } from '@heroicons/vue/24/outline'
import { logout } from './auth'

/** The floating menu. Settings opens from the home page. */
export const NAV = [
  { to: { name: 'home' }, label: 'nav.home', icon: HomeIcon, name: 'home' },
  { to: { name: 'calendar' }, label: 'nav.calendar', icon: CalendarDaysIcon, name: 'calendar' },
  { to: { name: 'goals', params: { period: 'daily' } }, label: 'nav.goals', icon: FlagIcon, name: 'goals' },
  { to: { name: 'events' }, label: 'nav.events', icon: CakeIcon, name: 'events' },
]

export async function signOut(router) {
  await logout()
  await router.push({ name: 'landing' })
}
