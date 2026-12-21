import { createApp } from 'vue'
import { createPinia } from 'pinia'
import PrimeVue from 'primevue/config'
import ToastService from 'primevue/toastservice'
import Aura from '@primeuix/themes/aura'
import { definePreset } from '@primeuix/themes'
import App from './App.vue'
import router from './router'
import { restoreSession, setExpiryHandler } from '@/composables/session'
import './styles/main.scss'

const preset = definePreset(Aura, { semantic: { primary: {
  50: '{violet.50}', 100: '{violet.100}', 200: '{violet.200}', 300: '{violet.300}', 400: '{violet.400}',
  500: '{violet.500}', 600: '{violet.600}', 700: '{violet.700}', 800: '{violet.800}', 900: '{violet.900}', 950: '{violet.950}',
} } })

import('./mocks/browser').then(({ worker }) => worker.start({
  serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` },
  onUnhandledFrame: 'bypass',
})).then(restoreSession).then(() => {
  const app = createApp(App)
  app.use(createPinia())
  app.use(PrimeVue, { theme: { preset, options: { darkModeSelector: false } } })
  app.use(ToastService)
  setExpiryHandler(() => router.replace('/auth'))
  app.use(router)
  app.mount('#app')
}).catch((error: unknown) => {
  console.error('Ошибка запуска приложения', error)
  const root = document.getElementById('app')
  if (root) root.textContent = 'Не удалось запустить приложение. Проверьте поддержку Service Worker и обновите страницу.'
})
