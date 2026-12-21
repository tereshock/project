import { computed, ref, type Ref } from 'vue'
import type { Booking } from '@/types'
import { rooms } from '@/static/rooms'
import { freeMinutes } from '@/helpers/dates'

export interface RoomFilters {
  search: string
  minCapacity: number | null
  minHours: number | null
  floor: number | null
  equipment: string[]
}
export type FilterErrors = Partial<Record<keyof RoomFilters, string>>

export function validateRoomFilters(value: RoomFilters): FilterErrors {
  const errors: FilterErrors = {}
  if (typeof value.search !== 'string' || value.search.length > 80 || /[\u0000-\u001f\u007f]/u.test(value.search))
    errors.search = 'Введите до 80 символов без управляющих знаков.'
  if (value.minCapacity !== null && (!Number.isInteger(value.minCapacity) || value.minCapacity < 1 || value.minCapacity > 1000))
    errors.minCapacity = 'Укажите целое число от 1 до 1000.'
  if (value.minHours !== null && (!Number.isFinite(value.minHours) || value.minHours < 0 || value.minHours > 9))
    errors.minHours = 'Укажите число от 0 до 9.'
  if (value.floor !== null && !rooms.some(room => room.floor === value.floor))
    errors.floor = 'Выберите существующий этаж.'
  const allowed = new Set(rooms.flatMap(room => room.equipment))
  if (!Array.isArray(value.equipment) || value.equipment.some(item => !allowed.has(item)))
    errors.equipment = 'Выберите оснащение из списка.'
  return errors
}

export function emptyRoomFilters(): RoomFilters {
  return { search: '', minCapacity: null, minHours: null, floor: null, equipment: [] }
}

export function useRoomFilters(date: Ref<string>, bookings: Ref<Booking[]>, now: Ref<number>) {
  const filters = ref<RoomFilters>(emptyRoomFilters())
  const errors = computed(() => validateRoomFilters(filters.value))
  const floors = [...new Set(rooms.map(room => room.floor))].sort((a, b) => a - b)
    .map(value => ({ label: `${value} этаж`, value }))
  const equipment = [...new Set(rooms.flatMap(room => room.equipment))].sort((a, b) => a.localeCompare(b, 'ru'))
  const free = computed(() => Object.fromEntries(rooms.map(room => [
    room.id, freeMinutes(date.value, bookings.value.filter(item => item.roomId === room.id), now.value),
  ])))
  const filteredRooms = computed(() => {
    if (Object.keys(errors.value).length) return []
    const value = filters.value
    const search = value.search.trim().toLocaleLowerCase('ru')
    return rooms.filter(room =>
      (!search || room.name.toLocaleLowerCase('ru').includes(search)) &&
      (value.minCapacity === null || room.capacity >= value.minCapacity) &&
      (value.minHours === null || (free.value[room.id] ?? 0) >= value.minHours * 60) &&
      (value.floor === null || room.floor === value.floor) &&
      value.equipment.every(item => room.equipment.includes(item)),
    )
  })
  const active = computed(() => {
    const value = filters.value
    return !!(value.search.trim() || value.minCapacity || value.minHours || value.floor !== null || value.equipment.length)
  })
  function reset() { filters.value = emptyRoomFilters() }
  return { filters, floors, equipment, free, filteredRooms, active, errors, reset }
}
