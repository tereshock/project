import type { Database, Session, StoredSession } from '@/types'
import { hashToken } from './crypto'

const KEY = 'meeting-room-db-v1'

export function readDatabase(): Promise<Database> {
  return Promise.resolve().then(() => {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { users: [], sessions: [], bookings: [] }
    const data = JSON.parse(raw) as Database | null
    if (!data || !Array.isArray(data.users) || !Array.isArray(data.sessions) || !Array.isArray(data.bookings))
      throw new Error('Хранилище повреждено.')
    const legacy = data.sessions.some(item => item && 'token' in item)
    if (!legacy) return data
    // Replace old plaintext tokens while preserving valid sessions.
    return Promise.all(data.sessions.map((item): Promise<StoredSession | null> => {
      const old = item as StoredSession & Partial<Session>
      if (typeof old.tokenHash === 'string') return Promise.resolve({ tokenHash: old.tokenHash, userId: old.userId, expiresAt: old.expiresAt })
      if (typeof old.token !== 'string' || !/^[a-f0-9]{64}$/.test(old.token)) return Promise.resolve(null)
      return hashToken(old.token).then(tokenHash => ({ tokenHash, userId: old.userId, expiresAt: old.expiresAt }))
    })).then(sessions => {
      data.sessions = sessions.filter((item): item is StoredSession => item !== null)
      if (localStorage.getItem(KEY) === raw) localStorage.setItem(KEY, JSON.stringify(data))
      return data
    })
  })
}

export function writeDatabase(data: Database): Promise<void> {
  return Promise.resolve().then(() => { localStorage.setItem(KEY, JSON.stringify(data)) })
}

// Serialize writes across tabs where Web Locks is available.
export function mutateDatabase<T>(change: (data: Database) => Promise<T>): Promise<T> {
  const run = () => readDatabase().then(data => change(data).then(result => writeDatabase(data).then(() => result)))
  if (navigator.locks) return navigator.locks.request(KEY, run)
  return run()
}
