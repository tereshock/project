<script setup lang="ts">
import { useRouter } from 'vue-router'
import { ref, watch } from 'vue'
import Button from 'primevue/button'
import Popover from 'primevue/popover'
import AppToast from '@/components/AppToast.vue'
import RoomIcon from '@/components/icons/RoomIcon.vue'
import MenuIcon from '@/components/icons/MenuIcon.vue'
import ChevronIcon from '@/components/icons/ChevronIcon.vue'
import ExitIcon from '@/components/icons/ExitIcon.vue'
import { session, logout } from '@/composables/session'
import { errorMessage, notify } from '@/composables/notifications'

const router = useRouter()
const accountMenu = ref<InstanceType<typeof Popover> | null>(null)
const mobileMenu = ref<InstanceType<typeof Popover> | null>(null)
const accountOpen = ref(false)
const mobileOpen = ref(false)
watch(() => router.currentRoute.value.fullPath, () => {
  accountMenu.value?.hide()
  mobileMenu.value?.hide()
})
function signOut() {
  accountMenu.value?.hide()
  logout().catch((error: unknown) => notify(`Не удалось подтвердить выход на сервере. ${errorMessage(error)}`))
    .then(() => router.replace('/auth'))
}
</script>

<template>
  <AppToast />
  <header v-if="session" class="topbar">
    <div class="topbar-inner">
      <RouterLink to="/rooms" class="brand"><span class="brand-mark"><RoomIcon :size="24" /></span> Roomspace</RouterLink>
      <nav class="main-nav desktop-nav" aria-label="Основная навигация">
        <RouterLink to="/rooms" class="nav-link" active-class="nav-current">Переговорные</RouterLink>
        <RouterLink to="/my-bookings" class="nav-link" active-class="nav-current">Мои брони</RouterLink>
      </nav>
      <div class="account">
        <button class="mobile-menu-button" type="button" aria-label="Меню навигации" aria-controls="mobile-navigation"
          :aria-expanded="mobileOpen" @click="mobileMenu?.toggle($event)"><MenuIcon /></button>
        <button class="account-button" type="button" :aria-label="`Аккаунт ${session.username}`" aria-controls="account-options" :aria-expanded="accountOpen"
          @click="accountMenu?.toggle($event)">
          <span class="avatar">{{ session.username.slice(0, 1).toUpperCase() }}</span>
          <span class="account-name">{{ session.username }}</span><ChevronIcon />
        </button>
      </div>
      <Popover ref="accountMenu" id="account-options" @show="accountOpen = true" @hide="accountOpen = false">
        <div class="account-popover">
          <strong>{{ session.username }}</strong>
          <Button class="sign-out-button" severity="danger" text @click="signOut">
            <ExitIcon /> <span>Выйти</span>
          </Button>
        </div>
      </Popover>
      <Popover ref="mobileMenu" id="mobile-navigation" @show="mobileOpen = true" @hide="mobileOpen = false">
        <nav class="mobile-nav" aria-label="Мобильная навигация">
          <RouterLink to="/rooms" @click="mobileMenu?.hide()">Переговорные</RouterLink>
          <RouterLink to="/my-bookings" @click="mobileMenu?.hide()">Мои брони</RouterLink>
        </nav>
      </Popover>
    </div>
  </header>
  <RouterView />
</template>
