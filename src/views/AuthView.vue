<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Password from 'primevue/password'
import RoomIcon from '@/components/icons/RoomIcon.vue'
import FieldError from '@/components/FieldError.vue'
import { authenticate } from '@/composables/session'
import { credentialErrors, firstError, type FieldErrors } from '@/helpers/validation'
import { RequestError } from '@/api/client'
import { errorMessage, notify } from '@/composables/notifications'
import { safeReturnPath } from '@/helpers/navigation'

const router = useRouter()
const route = useRoute()
const mode = ref<'login' | 'register'>('login')
const username = ref('')
const password = ref('')
const busy = ref(false)
const fields = ref<FieldErrors>({})
watch(username, () => { delete fields.value.username })
watch(password, () => { delete fields.value.password })
function submit() {
  if (busy.value) return
  fields.value = credentialErrors(username.value, password.value)
  const error = firstError(fields.value)
  if (error) { notify(error); return }
  busy.value = true
  authenticate(mode.value, username.value.trim(), password.value).then(() => {
    password.value = ''
    return router.replace(safeReturnPath(route.query.returnTo))
  }).catch((reason: unknown) => {
    if (reason instanceof RequestError) fields.value = reason.fields
    notify(errorMessage(reason))
  }).finally(() => { busy.value = false })
}
function switchMode() {
  mode.value = mode.value === 'login' ? 'register' : 'login'
  password.value = ''
  fields.value = {}
}
</script>

<template>
  <main class="auth-layout">
    <section class="auth-intro">
      <div class="brand brand-light"><span class="brand-mark"><RoomIcon :size="25" /></span> Roomspace</div>
      <div class="intro-copy"><span class="eyebrow">РАБОЧЕЕ ПРОСТРАНСТВО</span>
        <h1>Место для каждой встречи.</h1>
        <p>Выбирайте переговорные, проверяйте расписание и бронируйте время для команды.</p>
      </div>
      <div class="intro-footer">Roomspace · Переговорные</div>
    </section>
    <section class="auth-panel">
      <div class="auth-form">
        <span class="eyebrow">АККАУНТ</span>
        <h1>{{ mode === 'login' ? 'Вход в систему' : 'Регистрация' }}</h1>
        <p class="muted">{{ mode === 'login' ? 'Войдите, чтобы бронировать переговорные.' : 'Создайте аккаунт для бронирования.' }}</p>
        <form class="form-stack" novalidate @submit.prevent="submit">
          <label for="username">Логин</label>
          <InputText id="username" v-model="username" autocomplete="username" maxlength="32" placeholder="Ваш логин" required
            :invalid="!!fields.username" :aria-invalid="!!fields.username" :aria-describedby="fields.username ? 'username-error' : undefined" />
          <FieldError id="username-error" :message="fields.username" />
          <label for="password">Пароль</label>
          <Password v-model="password" input-id="password" :feedback="false" toggle-mask :invalid="!!fields.password"
            :input-props="{ autocomplete: mode === 'login' ? 'current-password' : 'new-password', maxlength: 128, required: true, 'aria-invalid': !!fields.password, 'aria-describedby': fields.password ? 'password-error' : undefined }" placeholder="Не менее 8 символов" />
          <FieldError id="password-error" :message="fields.password" />
          <Button type="submit" :label="mode === 'login' ? 'Войти' : 'Создать аккаунт'" :loading="busy" />
        </form>
        <div class="switch-mode">{{ mode === 'login' ? 'Нет аккаунта?' : 'Уже есть аккаунт?' }}
          <Button :label="mode === 'login' ? 'Зарегистрироваться' : 'Войти'" text :disabled="busy" @click="switchMode" />
        </div>
      </div>
    </section>
  </main>
</template>
