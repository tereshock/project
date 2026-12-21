import { ref, watch, onBeforeUnmount, onMounted } from 'vue'
import { bookingApi } from '@/api/bookings'
import { RequestError } from '@/api/client'
import type { Booking } from '@/types'
import { bookingDisplayDate } from '@/helpers/dates'
import { errorMessage, notify } from './notifications'

export function useBookings() {
  const date = ref(bookingDisplayDate())
  const bookings = ref<Booking[]>([])
  const loading = ref(false)
  const error = ref('')
  let version = 0
  function refresh(): Promise<void> {
    const current = ++version
    loading.value = true
    error.value = ''
    return bookingApi.list(date.value).then(items => {
      if (current === version) bookings.value = items
    }).catch((reason: unknown) => {
      if (current === version) { error.value = errorMessage(reason); notify(error.value) }
    }).finally(() => { if (current === version) loading.value = false })
  }
  watch(date, () => { bookings.value = []; refresh() }, { immediate: true })
  function sync(event: StorageEvent) {
    if (event.key === 'meeting-room-db-v1' || event.key === null) refresh()
  }
  onMounted(() => window.addEventListener('storage', sync))
  onBeforeUnmount(() => { version++; window.removeEventListener('storage', sync) })
  return { date, bookings, loading, error, refresh }
}

export function isConflict(error: unknown): boolean {
  return error instanceof RequestError && error.status === 409
}

export function useMyBookings() {
  const bookings = ref<Booking[]>([])
  const loading = ref(false)
  const error = ref('')
  let version = 0
  function refresh(): Promise<void> {
    const current = ++version
    loading.value = true
    error.value = ''
    return bookingApi.mine().then(items => {
      if (current === version) bookings.value = items
    }).catch((reason: unknown) => {
      if (current === version) { error.value = errorMessage(reason); notify(error.value) }
    }).finally(() => { if (current === version) loading.value = false })
  }
  function sync(event: StorageEvent) {
    if (event.key === 'meeting-room-db-v1' || event.key === null) refresh()
  }
  onMounted(() => { window.addEventListener('storage', sync); refresh() })
  onBeforeUnmount(() => { version++; window.removeEventListener('storage', sync) })
  return { bookings, loading, error, refresh }
}
