import type { Database } from '@/types'

const WINDOW = 15 * 60 * 1000
const USER_LIMIT = 5
const GLOBAL_LIMIT = 30

function current(data: Database, now: number) {
  return (data.loginAttempts ?? []).filter(item => item.expiresAt > now)
}

export function loginBlocked(data: Database, username: string, now = Date.now()): boolean {
  return current(data, now).some(item =>
    (item.key === '*' && item.failures >= GLOBAL_LIMIT) ||
    (item.key === username.toLowerCase() && item.failures >= USER_LIMIT),
  )
}

export function recordFailure(data: Database, username: string, now = Date.now()) {
  const attempts = current(data, now)
  for (const key of ['*', username.toLowerCase()]) {
    const attempt = attempts.find(item => item.key === key)
    if (attempt) attempt.failures++
    else attempts.push({ key, failures: 1, expiresAt: now + WINDOW })
  }
  // Keep the global counter even when many distinct usernames are attempted.
  data.loginAttempts = [...attempts.filter(item => item.key === '*'), ...attempts.filter(item => item.key !== '*').slice(-100)]
}

export function clearUserFailures(data: Database, username: string) {
  data.loginAttempts = current(data, Date.now()).filter(item => item.key !== username.toLowerCase())
}

export function reserveRegistration(data: Database, now = Date.now()): boolean {
  const attempts = current(data, now)
  let registration = attempts.find(item => item.key === '#registration')
  if (!registration) {
    registration = { key: '#registration', failures: 0, expiresAt: now + WINDOW }
    attempts.push(registration)
  }
  if (registration.failures >= 10) return false
  registration.failures++
  data.loginAttempts = attempts
  return true
}
