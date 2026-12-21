<script setup lang="ts">
import type { Booking } from '@/types'
import { minutes, prettyDate } from '@/helpers/dates'
import { WORK_START, WORK_END } from '@/static/time'

defineProps<{ bookings: Booking[]; userId: string }>()
const opening = minutes(WORK_START)
const duration = minutes(WORK_END) - opening
function segment(booking: Booking) {
  const left = (minutes(booking.start) - opening) / duration * 100
  const width = (minutes(booking.end) - minutes(booking.start)) / duration * 100
  return { left: `${left}%`, width: `${width}%` }
}
function tooltipSide(booking: Booking) {
  const center = (minutes(booking.start) + minutes(booking.end)) / 2
  return center < opening + duration * .25 ? 'tip-left' : center > opening + duration * .75 ? 'tip-right' : ''
}
</script>

<template>
  <div class="timeline" aria-label="Занятость с 09:00 до 18:00">
    <span v-for="booking in bookings" :key="booking.id" tabindex="0" role="img" class="timeline-segment"
      :class="[{ 'owned-segment': booking.userId === userId }, tooltipSide(booking)]"
      :style="segment(booking)" :aria-describedby="`booking-tip-${booking.id}`"
      :aria-label="`${booking.start}–${booking.end}, ${booking.title || 'Встреча'}`">
      <span :id="`booking-tip-${booking.id}`" class="timeline-tooltip" role="tooltip">
        <strong>{{ booking.title || 'Встреча' }}</strong>
        <span>{{ prettyDate(booking.date) }}, {{ booking.start }}–{{ booking.end }}</span>
        <span>{{ booking.userId === userId ? 'Ваша бронь' : booking.username }}</span>
      </span>
    </span>
  </div>
  <div class="timeline-labels"><span>09:00</span><span>18:00</span></div>
</template>
