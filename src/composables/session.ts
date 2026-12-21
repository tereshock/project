import { ref } from 'vue'
import type { Session } from '@/types'
import { request, setBearer, onUnauthorized } from '@/api/client'

const KEY = 'meeting-room-token'
export const session = ref<Session | null>(null)
let timer: ReturnType<typeof setTimeout> | undefined
let onExpire: (() => void) | undefined

function saveToken(token: string | null): Promise<void> {
  return Promise.resolve().then(() => {
    if (token) sessionStorage.setItem(KEY, token)
    else sessionStorage.removeItem(KEY)
  })
}

function clearSession(previousToken: string | null = session.value?.token ?? null) {
  if (timer) clearTimeout(timer)
  session.value = null
  setBearer('')
  return Promise.resolve().then(() => sessionStorage.getItem(KEY)).then(token => {
    if (token === previousToken) return saveToken(null)
  })
}

function activate(value: Session): Promise<void> {
  session.value = value
  setBearer(value.token)
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => { clearSession().then(() => onExpire?.()) }, Math.max(0, value.expiresAt - Date.now()))
  return saveToken(value.token)
}

export function setExpiryHandler(handler: () => void) { onExpire = handler }

export function restoreSession(): Promise<void> {
  return Promise.resolve().then(() => {
    const token = sessionStorage.getItem(KEY)
    // Migrate the previous persistent browser token into this tab.
    const legacy = localStorage.getItem(KEY)
    if (legacy) {
      if (!token) sessionStorage.setItem(KEY, legacy)
      localStorage.removeItem(KEY)
    }
    return token ?? legacy
  }).then(token => {
    if (!token) return
    setBearer(token)
    return request<Session>('/session').then(activate).catch(() => clearSession(token))
  })
}

export function authenticate(mode: 'login' | 'register', username: string, password: string): Promise<void> {
  return request<Session>(`/${mode}`, 'POST', { username, password }).then(activate)
}

export function logout(): Promise<void> {
  return request('/logout', 'POST').then(
    () => clearSession(),
    (error: unknown) => clearSession().then(() => { throw error }),
  )
}

onUnauthorized(() => { clearSession().then(() => onExpire?.()) })

window.addEventListener('storage', event => {
  if ((event.key === 'meeting-room-db-v1' || event.key === null) && session.value)
    request<Session>('/session').catch(() => undefined)
})

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && session.value && session.value.expiresAt <= Date.now())
    clearSession().then(() => onExpire?.())
})
