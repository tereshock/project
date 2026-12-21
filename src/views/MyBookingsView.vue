<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import BookingListItem from '@/components/BookingListItem.vue'
import BookingDialog from '@/components/BookingDialog.vue'
import RoomIcon from '@/components/icons/RoomIcon.vue'
import { useMyBookings } from '@/composables/bookings'
import { rooms } from '@/static/rooms'
import { moscowDate } from '@/helpers/dates'
import type { Booking } from '@/types'

const { bookings, loading, error, refresh } = useMyBookings()
const selected = ref<Booking | null>(null)
const visible = ref(false)
const room = computed(() => rooms.find(item => item.id === selected.value?.roomId) ?? null)
const sorted = computed(() => {
  const today = moscowDate()
  return [...bookings.value].sort((a, b) => {
    const aPast = a.date < today
    const bPast = b.date < today
    if (aPast !== bPast) return aPast ? 1 : -1
    const order = (a.date + a.start).localeCompare(b.date + b.start)
    return aPast ? -order : order
  })
})
function roomName(id: string) { return rooms.find(item => item.id === id)?.name ?? 'Переговорная' }
function edit(booking: Booking) { selected.value = booking; visible.value = true }
</script>

<template>
  <main class="workspace">
    <section class="hero">
      <div class="hero-pattern" aria-hidden="true"></div>
      <div class="hero-copy"><span class="eyebrow">ЛИЧНОЕ РАСПИСАНИЕ</span><h1>Мои брони</h1>
        <p>Просматривайте и изменяйте свои бронирования переговорных.</p></div>
    </section>
    <section class="rooms-section" aria-labelledby="my-bookings-heading">
      <div class="section-heading">
        <div><span class="eyebrow">БРОНИРОВАНИЯ</span><h2 id="my-bookings-heading">Ваши встречи <span class="count">{{ sorted.length }}</span></h2></div>
        <Button label="Обновить" severity="secondary" outlined :loading="loading" @click="refresh" />
      </div>
      <p v-if="loading" class="state-message" role="status">Загрузка бронирований…</p>
      <div v-else-if="error" class="state-message" role="alert">{{ error }} <Button label="Повторить" text @click="refresh" /></div>
      <div v-else-if="!sorted.length" class="state-message empty-bookings">
        <p>У вас пока нет бронирований.</p>
        <RouterLink to="/rooms">Выбрать переговорную</RouterLink>
      </div>
      <div v-else class="room-grid">
        <article v-for="booking in sorted" :key="booking.id" class="room-card my-booking-card">
          <div class="card-head"><div class="room-icon"><RoomIcon :size="29" /></div>
            <span class="floor-tag">{{ booking.date < moscowDate() ? 'Прошедшая' : 'Запланирована' }}</span>
          </div>
          <h2>{{ roomName(booking.roomId) }}</h2>
          <BookingListItem :booking="booking" owned show-date @edit="edit(booking)" />
        </article>
      </div>
    </section>
    <BookingDialog v-model:visible="visible" :room="room" :booking="selected" :date="selected?.date ?? moscowDate()"
      @changed="refresh" @conflict="refresh" />
  </main>
</template>
