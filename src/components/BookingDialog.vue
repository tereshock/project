<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Dialog from 'primevue/dialog'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import FieldError from './FieldError.vue'
import type { AvailableSlot, Booking, BookingInput, Room } from '@/types'
import { bookingApi } from '@/api/bookings'
import { bookingErrors, firstError, type FieldErrors } from '@/helpers/validation'
import { RequestError } from '@/api/client'
import { minutes, moscowDate, nextInterval, prettyDate, validDate } from '@/helpers/dates'
import { errorMessage, notify } from '@/composables/notifications'
import { isConflict } from '@/composables/bookings'

const props = defineProps<{ visible: boolean; room: Room | null; date: string; booking: Booking | null }>()
const emit = defineEmits<{ 'update:visible': [value: boolean]; changed: [date: string]; conflict: [] }>()
const form = ref<BookingInput>({ roomId: '', date: '', start: '09:00', end: '10:00', title: '' })
const error = ref('')
const fields = ref<FieldErrors>({})
const busy = ref(false)
const confirming = ref(false)
const suggestion = ref<AvailableSlot | null>(null)
const availabilityState = ref<'idle' | 'loading' | 'ready' | 'error'>('idle')
const retry = ref(0)
let availabilityRequest = 0
const duration = computed(() => {
  const value = minutes(form.value.end) - minutes(form.value.start)
  return Number.isInteger(value) && value >= 30 && value <= 120 ? value : 30
})
const errorFields = [
  { key: 'roomId', id: 'room-error' }, { key: 'title', id: 'title-error' },
  { key: 'date', id: 'date-error' }, { key: 'start', id: 'start-error' }, { key: 'end', id: 'end-error' },
] as const
const generalError = computed(() => Object.values(fields.value).includes(error.value) ? '' : error.value)
const canApply = computed(() => !!suggestion.value && (suggestion.value.date !== form.value.date ||
  suggestion.value.start !== form.value.start || suggestion.value.end !== form.value.end))

watch([() => props.visible, () => props.room?.id, () => props.booking?.id, () => form.value.date, duration, retry], () => {
  const requestId = ++availabilityRequest
  suggestion.value = null
  const date = form.value.date
  const roomId = props.room?.id
  if (!props.visible || !roomId || !validDate(date) || date < moscowDate()) {
    availabilityState.value = 'idle'
    return
  }
  availabilityState.value = 'loading'
  bookingApi.availability(roomId, date, duration.value, props.booking?.id).then(result => {
    if (requestId !== availabilityRequest) return
    suggestion.value = result.slot
    availabilityState.value = 'ready'
  }).catch(() => {
    if (requestId === availabilityRequest) availabilityState.value = 'error'
  })
})

function applySuggestion() {
  if (!suggestion.value) return
  const { date, start, end } = suggestion.value
  Object.assign(form.value, { date, start, end })
  clearErrors()
}
watch(() => props.visible, visible => {
  if (!visible || !props.room) return
  const booking = props.booking
  form.value = booking ? { roomId: booking.roomId, date: booking.date, start: booking.start, end: booking.end, title: booking.title }
    : { roomId: props.room.id, date: props.date, ...(nextInterval(props.date) ?? { start: '09:00', end: '10:00' }), title: '' }
  error.value = ''
  fields.value = {}
  confirming.value = false
})
function save() {
  if (busy.value) return
  fields.value = bookingErrors(form.value)
  error.value = firstError(fields.value) ?? ''
  if (error.value) { notify(error.value); return }
  busy.value = true
  const input = { ...form.value }
  const operation = props.booking ? bookingApi.update(props.booking.id, input) : bookingApi.create(input)
  operation.then(() => {
    notify('Бронирование сохранено.', 'success')
    emit('changed', input.date)
    emit('update:visible', false)
  }).catch((reason: unknown) => {
    error.value = errorMessage(reason)
    if (reason instanceof RequestError) fields.value = reason.fields
    notify(error.value)
    if (isConflict(reason)) { retry.value++; emit('conflict') }
  }).finally(() => { busy.value = false })
}
function clearErrors() {
  fields.value = {}
  error.value = ''
}
function remove() {
  if (!props.booking || busy.value) return
  busy.value = true
  bookingApi.remove(props.booking.id).then(() => {
    notify('Бронирование удалено.', 'success')
    emit('changed', form.value.date)
    emit('update:visible', false)
  }).catch((reason: unknown) => { notify(errorMessage(reason)); emit('conflict') })
    .finally(() => { busy.value = false })
}
</script>

<template>
  <Dialog :visible="visible" :header="booking ? 'Редактировать бронь' : 'Новое бронирование'" modal :draggable="false"
    :closable="!busy" :style="{ width: 'min(460px, calc(100vw - 32px))' }" @update:visible="emit('update:visible', $event)">
    <p class="dialog-subtitle">Переговорная «{{ room?.name }}» · Москва</p>
    <form class="form-stack" novalidate @submit.prevent="save" @input="clearErrors">
      <label for="booking-title">Название встречи</label>
      <InputText id="booking-title" v-model="form.title" maxlength="100" placeholder="Например, командная встреча"
        :invalid="!!fields.title" :aria-invalid="!!fields.title" :aria-describedby="fields.title ? 'title-error' : undefined" />
      <label for="booking-date">Дата</label>
      <input id="booking-date" v-model="form.date" class="native-input" type="date" :min="moscowDate()" required
        :aria-invalid="!!fields.date" :aria-describedby="fields.date ? 'date-error' : undefined" />
      <div class="time-fields">
        <div><label for="booking-start">Начало</label><input id="booking-start" v-model="form.start" class="native-input" type="time" min="09:00" max="18:00" required
          :aria-invalid="!!fields.start" :aria-describedby="fields.start ? 'start-error' : undefined" /></div>
        <div><label for="booking-end">Окончание</label><input id="booking-end" v-model="form.end" class="native-input" type="time" min="09:00" max="18:00" required
          :aria-invalid="!!fields.end" :aria-describedby="fields.end ? 'end-error' : undefined" /></div>
      </div>
      <small class="muted">09:00–18:00 · от 30 минут до 2 часов</small>
      <div class="availability-hint" aria-live="polite">
        <small v-if="availabilityState === 'loading'" class="muted">Проверяем свободное время…</small>
        <template v-else-if="availabilityState === 'ready' && suggestion">
          <small>Свободное начало для выбранной длительности — {{ prettyDate(suggestion.date) }}, {{ suggestion.start }}–{{ suggestion.end }}.</small>
          <Button v-if="canApply" type="button" label="Выбрать это время" size="small" text @click="applySuggestion" />
        </template>
        <small v-else-if="availabilityState === 'ready'" class="muted">В ближайшие 7 дней свободного интервала такой длительности нет.</small>
        <template v-else-if="availabilityState === 'error'">
          <small class="muted">Не удалось проверить свободное время.</small>
          <Button type="button" label="Повторить" size="small" text @click="retry++" />
        </template>
      </div>
      <div v-if="error || Object.keys(fields).length" class="form-errors" role="alert">
        <FieldError v-for="field in errorFields" :id="field.id" :key="field.key" :message="fields[field.key]" />
        <small v-if="generalError" class="form-error">{{ generalError }}</small>
      </div>
      <div class="dialog-actions">
        <Button type="submit" label="Сохранить" :loading="busy" />
        <Button type="button" label="Отмена" severity="secondary" text :disabled="busy" @click="emit('update:visible', false)" />
      </div>
    </form>
    <div v-if="booking" class="delete-area">
      <template v-if="confirming">
        <span>Удалить бронь?</span>
        <Button label="Да, удалить" severity="danger" text :disabled="busy" @click="remove" />
        <Button label="Нет" severity="secondary" text @click="confirming = false" />
      </template>
      <Button v-else label="Удалить бронь" severity="danger" text @click="confirming = true" />
    </div>
  </Dialog>
</template>
