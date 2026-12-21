import { MOSCOW_OFFSET } from '@/static/time'
import type { AvailableSlot, Booking } from '@/types'

export function moscowDate(now = Date.now()): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now)
}

export function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T12:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function minutes(value: string): number {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return NaN
  const [hours = 0, mins = 0] = value.split(':').map(Number)
  return hours * 60 + mins
}

export function moscowTimestamp(date: string, time: string): number {
  return new Date(`${date}T${time}:00${MOSCOW_OFFSET}`).getTime()
}

export function addDays(date: string, days: number): string {
  const result = new Date(`${date}T12:00:00Z`)
  result.setUTCDate(result.getUTCDate() + days)
  return result.toISOString().slice(0, 10)
}

export function bookingDisplayDate(now = Date.now()): string {
  const today = moscowDate(now)
  return now >= moscowTimestamp(today, '18:00') ? addDays(today, 1) : today
}

export function availableSlot(date: string, bookings: Booking[], duration: number, now = Date.now()): AvailableSlot | null {
  if (!validDate(date) || !Number.isInteger(duration) || duration < 30 || duration > 120) return null
  let cursor = Math.max(moscowTimestamp(date, '09:00'), Math.ceil(now / 60000) * 60000)
  const closing = moscowTimestamp(date, '18:00')
  const slot = (): AvailableSlot => {
    const format = (timestamp: number) => new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Moscow', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).format(timestamp)
    return { date, start: format(cursor), end: format(cursor + duration * 60000) }
  }
  for (const booking of bookings.filter(item => item.date === date).sort((a, b) => a.start.localeCompare(b.start))) {
    const start = moscowTimestamp(date, booking.start)
    const end = moscowTimestamp(date, booking.end)
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= cursor) continue
    if (Math.min(start, closing) - cursor >= duration * 60000) return slot()
    cursor = Math.max(cursor, end)
  }
  return closing - cursor >= duration * 60000 ? slot() : null
}

export function nextInterval(date: string, now = Date.now()): { start: string; end: string } | null {
  if (!validDate(date) || date < moscowDate(now)) return null
  const opening = moscowTimestamp(date, '09:00')
  const start = Math.max(opening, Math.ceil(now / 1800000) * 1800000)
  const closing = moscowTimestamp(date, '18:00')
  if (start + 1800000 > closing) return null
  const end = Math.min(start + 3600000, closing)
  const format = (timestamp: number) => new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Moscow', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(timestamp)
  return { start: format(start), end: format(end) }
}

export function bookingDisabledReason(date: string, bookings: Booking[], now = Date.now()): string {
  if (!validDate(date)) return 'Сначала выберите корректную дату встречи.'
  if (date < moscowDate(now)) return 'Нельзя бронировать прошедшие даты.'
  let cursor = Math.max(moscowTimestamp(date, '09:00'), Math.ceil(now / 60000) * 60000)
  const closing = moscowTimestamp(date, '18:00')
  const minimum = 30 * 60000
  for (const booking of [...bookings].sort((a, b) => a.start.localeCompare(b.start))) {
    const start = moscowTimestamp(date, booking.start)
    const end = moscowTimestamp(date, booking.end)
    if (end <= cursor) continue
    if (Math.min(start, closing) - cursor >= minimum) return ''
    cursor = Math.max(cursor, end)
  }
  return closing - cursor >= minimum ? '' : 'На выбранную дату нет свободного интервала от 30 минут.'
}

export function freeMinutes(date: string, bookings: Booking[], now = Date.now()): number {
  if (!validDate(date)) return 0
  const opening = Math.max(moscowTimestamp(date, '09:00'), now)
  const closing = moscowTimestamp(date, '18:00')
  if (opening >= closing) return 0
  let cursor = opening
  let free = 0
  for (const booking of [...bookings].sort((a, b) => a.start.localeCompare(b.start))) {
    const start = Math.max(opening, moscowTimestamp(date, booking.start))
    const end = Math.min(closing, moscowTimestamp(date, booking.end))
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= cursor || start >= closing) continue
    free += Math.max(0, start - cursor)
    cursor = Math.max(cursor, end)
  }
  return Math.floor((free + Math.max(0, closing - cursor)) / 60000)
}

export function formatFreeMinutes(value: number): string {
  const hours = Math.floor(value / 60)
  const minutes = value % 60
  if (!hours) return `${minutes} мин`
  return minutes ? `${hours} ч ${minutes} мин` : `${hours} ч`
}

export function prettyDate(value: string): string {
  if (!validDate(value)) return value
  return new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Europe/Moscow', day: 'numeric', month: 'long', weekday: 'long',
  }).format(moscowTimestamp(value, '12:00'))
}
