import { createRouter, createWebHistory } from 'vue-router'
import { session } from '@/composables/session'
import AuthView from '@/views/AuthView.vue'
import RoomsView from '@/views/RoomsView.vue'
import MyBookingsView from '@/views/MyBookingsView.vue'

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
  if (to.meta.requiresAuth && (!session.value || session.value.expiresAt <= Date.now())) return '/auth'
  if (to.path === '/auth' && session.value && session.value.expiresAt > Date.now()) return '/rooms'
})
export default router
