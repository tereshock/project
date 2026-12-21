import { createRouter, createWebHistory } from 'vue-router'
import { session } from '@/composables/session'
import AuthView from '@/views/AuthView.vue'
import RoomsView from '@/views/RoomsView.vue'
import MyBookingsView from '@/views/MyBookingsView.vue'
import { safeReturnPath } from '@/helpers/navigation'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', redirect: '/rooms' },
    { path: '/auth', component: AuthView },
    { path: '/rooms', component: RoomsView, meta: { requiresAuth: true } },
    { path: '/my-bookings', component: MyBookingsView, meta: { requiresAuth: true } },
    { path: '/:pathMatch(.*)*', redirect: '/rooms' },
  ],
})
router.beforeEach(to => {
  const authenticated = !!session.value && session.value.expiresAt > Date.now()
  if (to.meta.requiresAuth && !authenticated)
    return { path: '/auth', query: { returnTo: to.path }, replace: true }
  if (to.path === '/auth' && authenticated)
    return { path: safeReturnPath(to.query.returnTo), replace: true }
})
export default router
