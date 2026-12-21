export interface Room {
  id: string
  name: string
  capacity: number
  floor: number
  equipment: string[]
}

export interface BookingInput {
  roomId: string
  date: string
  start: string
  end: string
  title: string
}

export interface Booking extends BookingInput {
  id: string
  userId: string
  username: string
}

export interface AvailableSlot {
  date: string
  start: string
  end: string
}

export interface Session {
  token: string
  userId: string
  username: string
  expiresAt: number
}

export interface User {
  id: string
  username: string
  salt: string
  passwordHash: string
  iterations?: number
}

export interface StoredSession {
  tokenHash: string
  userId: string
  expiresAt: number
}

export interface LoginAttempt {
  key: string
  failures: number
  expiresAt: number
}

export interface Database {
  users: User[]
  sessions: StoredSession[]
  bookings: Booking[]
  loginAttempts?: LoginAttempt[]
}
