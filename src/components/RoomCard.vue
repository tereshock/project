<script setup lang="ts">
import { computed } from 'vue'
import Button from 'primevue/button'
import vTooltip from 'primevue/tooltip'
import RoomIcon from './icons/RoomIcon.vue'
import PeopleIcon from './icons/PeopleIcon.vue'
import Disclosure from './Disclosure.vue'
import BookingListItem from './BookingListItem.vue'
import BookingTimeline from './BookingTimeline.vue'
import type { Booking, Room } from '@/types'
import { formatFreeMinutes } from '@/helpers/dates'

const props = defineProps<{ room: Room; bookings: Booking[]; userId: string; disabledReason: string; freeMinutes: number }>()
const emit = defineEmits<{ create: []; edit: [booking: Booking] }>()
const sorted = computed(() => [...props.bookings].sort((a, b) => a.start.localeCompare(b.start)))
</script>

<template>
  <article class="room-card">
    <div class="card-head">
      <div class="card-title"><div class="room-icon"><RoomIcon :size="23" /></div><h2>{{ room.name }}</h2></div>
      <span class="floor-tag">{{ room.floor }} этаж</span>
    </div>
    <div class="room-meta"><PeopleIcon :size="17" /> {{ room.capacity }} мест</div>
    <div class="equipment"><span v-for="item in room.equipment" :key="item">{{ item }}</span></div>
    <div class="schedule">
      <div class="schedule-title"><span>Занятость</span><strong>Свободно {{ formatFreeMinutes(freeMinutes) }}</strong></div>
      <BookingTimeline :bookings="sorted" :user-id="userId" />
      <Disclosure v-if="sorted.length" class="booking-disclosure">
        <template #trigger="{ open }">{{ open ? 'Скрыть список' : 'Показать список' }}</template>
        <div class="booking-list" tabindex="0" aria-label="Бронирования переговорной">
          <BookingListItem v-for="item in sorted" :key="item.id" :booking="item" :owned="item.userId === userId" @edit="emit('edit', item)" />
        </div>
      </Disclosure>
    </div>
    <div v-tooltip.top="disabledReason || undefined" class="book-action" :tabindex="disabledReason ? 0 : undefined"
      :aria-label="disabledReason || undefined" :data-reason="disabledReason || undefined">
      <Button class="book-button" label="Забронировать" :disabled="!!disabledReason" outlined @click="emit('create')" />
    </div>
  </article>
</template>
