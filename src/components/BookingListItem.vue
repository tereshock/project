<script setup lang="ts">
import Button from 'primevue/button'
import type { Booking } from '@/types'
import { prettyDate } from '@/helpers/dates'

defineProps<{ booking: Booking; owned: boolean; showDate?: boolean }>()
defineEmits<{ edit: [] }>()
</script>

<template>
  <div class="booking-row" :class="{ 'owned-booking': owned }">
    <span>
      <strong>{{ booking.start }}–{{ booking.end }}</strong>
      <small>{{ booking.title || 'Встреча' }}</small>
      <small>Забронировал: {{ booking.username }}</small>
      <small v-if="showDate">{{ prettyDate(booking.date) }}</small>
    </span>
    <Button v-if="owned" label="Изменить" size="small" text @click="$emit('edit')" />
  </div>
</template>
