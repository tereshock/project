import type { BookingInput } from '@/types'
import { rooms } from '@/static/rooms'
import { WORK_END, WORK_START } from '@/static/time'
import { minutes, moscowTimestamp, validDate } from './dates'

export const fieldNames = ['username', 'password', 'roomId', 'date', 'start', 'end', 'title'] as const
export type FieldName = typeof fieldNames[number]
export type FieldErrors = Partial<Record<FieldName, string>>

export function firstError(errors: FieldErrors): string | null {
  return Object.values(errors)[0] ?? null
}

export function credentialErrors(username: unknown, password: unknown): FieldErrors {
  const errors: FieldErrors = {}
  if (typeof username !== 'string' || !/^[\p{L}\p{N}_-]{3,32}$/u.test(username.trim()))
    errors.username = 'Логин должен содержать 3–32 буквы, цифры, _ или -.'
  if (typeof password !== 'string' || password.length < 8 || password.length > 128 || !password.trim())
    errors.password = 'Пароль должен содержать 8–128 символов и не состоять из пробелов.'
  return errors
}

export function validateCredentials(username: string, password: string): string | null {
  return firstError(credentialErrors(username, password))
}

export function bookingErrors(value: unknown, now = Date.now()): FieldErrors {
  const errors: FieldErrors = {}
  const input = value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : {}
  if (typeof input.roomId !== 'string' || !rooms.some(room => room.id === input.roomId))
    errors.roomId = 'Переговорная не найдена.'
  if (typeof input.date !== 'string' || !validDate(input.date)) errors.date = 'Укажите корректную дату.'
  const start = typeof input.start === 'string' ? minutes(input.start) : NaN
  const end = typeof input.end === 'string' ? minutes(input.end) : NaN
  if (!Number.isFinite(start) || start < minutes(WORK_START) || start >= minutes(WORK_END))
    errors.start = 'Укажите время начала с 09:00 до 17:59.'
  if (!Number.isFinite(end) || end <= minutes(WORK_START) || end > minutes(WORK_END))
    errors.end = 'Укажите время окончания с 09:01 до 18:00.'
  if (!errors.start && !errors.end) {
    if (start >= end) errors.end = 'Окончание должно быть позже начала.'
    else if (end - start < 30 || end - start > 120) errors.end = 'Длительность должна составлять от 30 минут до 2 часов.'
    if (!errors.date && moscowTimestamp(input.date as string, input.start as string) < now)
      errors.start = 'Нельзя бронировать прошедшее время.'
  }
  if (typeof input.title !== 'string' || input.title.length > 100 || /[\u0000-\u001f\u007f]/u.test(input.title))
    errors.title = 'Название должно содержать не более 100 символов без управляющих знаков.'
  return errors
}

export function validateBooking(input: BookingInput, now = Date.now()): string | null {
  return firstError(bookingErrors(input, now))
}

export function parseFieldErrors(value: unknown): FieldErrors {
  const errors: FieldErrors = {}
  if (!value || typeof value !== 'object') return errors
  const record = value as Record<string, unknown>
  for (const field of fieldNames) {
    const message = record[field]
    if (typeof message === 'string' && message.length <= 250) errors[field] = message
  }
  return errors
}

export function overlaps(a: BookingInput, b: BookingInput): boolean {
  return a.roomId === b.roomId && a.date === b.date && a.start < b.end && b.start < a.end
}
