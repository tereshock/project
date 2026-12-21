<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import Button from 'primevue/button'
import RoomCard from '@/components/RoomCard.vue'
import RoomFilters from '@/components/RoomFilters.vue'
import BookingDialog from '@/components/BookingDialog.vue'
import { rooms } from '@/static/rooms'
import type { Booking, Room } from '@/types'
import { session } from '@/composables/session'
import { useBookings } from '@/composables/bookings'
import { useRoomFilters } from '@/composables/roomFilters'
import { notify } from '@/composables/notifications'
import { bookingDisabledReason, bookingDisplayDate, moscowDate, prettyDate, validDate } from '@/helpers/dates'

const { date, bookings, loading, error, refresh } = useBookings()
const selectedRoom = ref<Room | null>(null)
const selectedBooking = ref<Booking | null>(null)
const visible = ref(false)
const now = ref(Date.now())
const { filters, floors, equipment, free, filteredRooms, active, errors: filterErrors, reset } = useRoomFilters(date, bookings, now)
let clock: ReturnType<typeof setInterval> | undefined
onMounted(() => { clock = setInterval(() => {
  const previousDate = bookingDisplayDate(now.value)
  now.value = Date.now()
  if (date.value === previousDate) date.value = bookingDisplayDate(now.value)
}, 30000) })
onBeforeUnmount(() => { if (clock) clearInterval(clock) })
const roomBookings = computed(() => Object.fromEntries(rooms.map(room => [
  room.id, bookings.value.filter(item => item.roomId === room.id),
])))
const reasons = computed(() => Object.fromEntries(rooms.map(room => [
  room.id, bookingDisabledReason(date.value, roomBookings.value[room.id] ?? [], now.value),
])))
function create(room: Room) { selectedRoom.value = room; selectedBooking.value = null; visible.value = true }
function edit(room: Room, booking: Booking) { selectedRoom.value = room; selectedBooking.value = booking; visible.value = true }
function changed(newDate: string) {
  if (date.value === newDate) refresh()
  else date.value = newDate
}
function changeDate(event: Event) {
  const value = (event.target as HTMLInputElement).value
  if (validDate(value)) date.value = value
  else {
    (event.target as HTMLInputElement).value = date.value
    notify('Укажите корректную дату встречи.')
  }
}
</script>

<template>
  <main class="workspace">
    <section class="hero">
      <div class="hero-pattern" aria-hidden="true"></div>
      <div class="hero-copy"><span class="eyebrow">БРОНИРОВАНИЕ</span><h1>Переговорные комнаты</h1>
        <p>Найдите подходящую комнату и выберите время встречи.</p></div>
    </section>
    <section class="date-guide" aria-label="Выбор даты встречи">
      <div class="date-guide-copy"><span class="date-arrow" aria-hidden="true">→</span>
        <p>Выберите дату встречи, чтобы посмотреть бронирования и забронировать переговорную.</p>
      </div>
      <div class="date-panel"><label for="selected-date">Дата встречи</label>
        <input id="selected-date" type="date" :value="date" aria-describedby="date-zone" @change="changeDate" />
        <small id="date-zone">Московское время · UTC+3</small>
      </div>
    </section>
    <section aria-labelledby="rooms-heading" class="rooms-section">
      <div class="section-heading"><div><span class="eyebrow">ПРОСТРАНСТВА</span><h2 id="rooms-heading">Доступные переговорные <span class="count">{{ filteredRooms.length }} / {{ rooms.length }}</span></h2>
        <p class="muted">Расписание на {{ prettyDate(date) }}</p></div>
        <Button label="Обновить" severity="secondary" outlined :loading="loading" @click="refresh" />
      </div>
      <RoomFilters v-model="filters" :floors="floors" :equipment="equipment" :active="active" :errors="filterErrors" @reset="reset" />
      <p v-if="loading" class="state-message" role="status">Загрузка расписания…</p>
      <div v-else-if="error" class="state-message" role="alert">{{ error }} <Button label="Повторить" text @click="refresh" /></div>
      <p v-else-if="Object.keys(filterErrors).length" class="state-message">Исправьте значения фильтров.</p>
      <div v-else-if="!filteredRooms.length" class="state-message">
        <p>Переговорные по заданным фильтрам не найдены.</p>
        <Button label="Сбросить фильтры" text @click="reset" />
      </div>
      <div v-else class="room-grid">
        <RoomCard v-for="room in filteredRooms" :key="room.id" :room="room" :user-id="session?.userId ?? ''" :disabled-reason="reasons[room.id] ?? ''"
          :bookings="roomBookings[room.id] ?? []" :free-minutes="free[room.id] ?? 0" @create="create(room)" @edit="edit(room, $event)" />
      </div>
      <p v-if="date < moscowDate()" class="muted">Прошедшие даты доступны только для просмотра.</p>
    </section>
    <BookingDialog v-model:visible="visible" :room="selectedRoom" :booking="selectedBooking" :date="date" @changed="changed" @conflict="refresh" />
  </main>
</template>
