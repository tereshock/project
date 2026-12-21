export function safeReturnPath(value: unknown): '/rooms' | '/my-bookings' {
  return value === '/my-bookings' ? '/my-bookings' : '/rooms'
}
