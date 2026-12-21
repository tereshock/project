import type { AvailableSlot, Booking, BookingInput } from '@/types'
import { request } from './client'

export const bookingApi = {
  availability: (roomId: string, date: string, duration: number, excludeId?: string) => {
    const params = new URLSearchParams({ roomId, date, duration: String(duration) })
    if (excludeId) params.set('excludeId', excludeId)
    return request<{ slot: AvailableSlot | null }>(`/availability?${params}`)
  },
  list: (date: string) => request<Booking[]>(`/bookings?date=${encodeURIComponent(date)}`),
  mine: () => request<Booking[]>('/bookings/mine'),
  create: (input: BookingInput) => request<Booking>('/bookings', 'POST', input),
  update: (id: string, input: BookingInput) => request<Booking>(`/bookings/${encodeURIComponent(id)}`, 'PATCH', input),
  remove: (id: string) => request<{ ok: boolean }>(`/bookings/${encodeURIComponent(id)}`, 'DELETE'),
}
