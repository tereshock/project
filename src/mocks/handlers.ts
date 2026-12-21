import { http, HttpResponse } from 'msw'
import type { BookingInput, Database, Session, User } from '@/types'
import { bookingErrors, credentialErrors, firstError, overlaps, type FieldErrors } from '@/helpers/validation'
import { addDays, availableSlot, validDate } from '@/helpers/dates'
import { rooms } from '@/static/rooms'
import { SESSION_DURATION } from '@/static/time'
import { mutateDatabase, readDatabase } from './storage'
import { equalHash, hashPassword, hashToken, randomSecret, PASSWORD_ITERATIONS, LEGACY_PASSWORD_ITERATIONS } from './crypto'
import { readJson, RequestBodyError } from './request'
import { clearUserFailures, loginBlocked, recordFailure, reserveRegistration } from './loginAttempts'

class ApiError extends Error {
  constructor(message: string, public status = 409, public fields?: FieldErrors) { super(message) }
}

function failure(error: unknown) {
  const message = error instanceof ApiError || error instanceof RequestBodyError ? error.message : 'Не удалось обработать запрос.'
  const code = error instanceof ApiError && error.status === 401 ? 'SESSION_EXPIRED' : 'CONFLICT'
  return HttpResponse.json({ message, code, fields: error instanceof ApiError ? error.fields : undefined }, { status: 409 })
}

function validateFields(fields: FieldErrors) {
  const message = firstError(fields)
  if (message) throw new ApiError(message, 409, fields)
}

function allowedFields(body: unknown, allowed: string[]) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(key => !allowed.includes(key)))
    throw new ApiError('Некорректные поля запроса.')
}

function authorize(request: Request, data: Database): Promise<Session> {
  const token = request.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]
  if (!token) return Promise.reject(new ApiError('Сессия истекла. Войдите снова.', 401))
  return hashToken(token).then(tokenHash => {
    const stored = data.sessions.find(item => equalHash(item.tokenHash, tokenHash) && item.expiresAt > Date.now())
    const user = stored && data.users.find(item => item.id === stored.userId)
    if (!stored || !user) throw new ApiError('Сессия истекла. Войдите снова.', 401)
    return { token, userId: user.id, username: user.username, expiresAt: stored.expiresAt }
  })
}

function createSession(data: Database, user: User): Promise<Session> {
  const session = { token: randomSecret(), userId: user.id, username: user.username, expiresAt: Date.now() + SESSION_DURATION }
  return hashToken(session.token).then(tokenHash => {
    data.sessions = data.sessions.filter(item => item.expiresAt > Date.now())
    data.sessions.push({ tokenHash, userId: user.id, expiresAt: session.expiresAt })
    return session
  })
}

function credentials(body: unknown): { username: string; password: string } {
  allowedFields(body, ['username', 'password'])
  const { username, password } = body as Record<string, unknown>
  validateFields(credentialErrors(username, password))
  return { username: (username as string).trim(), password: password as string }
}

function bookingInput(body: unknown): BookingInput {
  allowedFields(body, ['roomId', 'date', 'start', 'end', 'title'])
  const { roomId, date, start, end, title = '' } = body as Record<string, unknown>
  validateFields(bookingErrors({ roomId, date, start, end, title }))
  return { roomId, date, start, end, title: (title as string).trim() } as BookingInput
}

function checkBooking(input: BookingInput, data: Database, excludeId?: string) {
  validateFields(bookingErrors(input))
  if (data.bookings.some(item => item.id !== excludeId && overlaps(item, input)))
    throw new ApiError('Это время уже занято. Выберите другой интервал.', 409, {
      start: 'Интервал пересекается с другой бронью.', end: 'Выберите другой интервал.',
    })
}

function login(username: string, password: string): Promise<Session> {
  const blocked = () => new ApiError('Слишком много попыток входа. Попробуйте через 15 минут.')
  return readDatabase().then(data => {
    if (loginBlocked(data, username)) throw blocked()
    const user = data.users.find(item => item.username.toLowerCase() === username.toLowerCase())
    const iterations = user?.iterations === LEGACY_PASSWORD_ITERATIONS || (user && !user.iterations)
      ? LEGACY_PASSWORD_ITERATIONS : PASSWORD_ITERATIONS
    return hashPassword(password, user?.salt ?? 'invalid-user-salt', iterations).then(hash => {
      const verified = !!user && equalHash(hash, user.passwordHash)
      const upgrade = verified && iterations < PASSWORD_ITERATIONS && user
        ? hashPassword(password, user.salt) : Promise.resolve(null)
      return upgrade.then(upgradedHash => mutateDatabase(latest => {
        if (loginBlocked(latest, username)) throw blocked()
        const current = latest.users.find(item => item.id === user?.id)
        if (!verified || !current || current.passwordHash !== user?.passwordHash) {
          recordFailure(latest, username)
          return Promise.resolve(null)
        }
        if (upgradedHash) { current.passwordHash = upgradedHash; current.iterations = PASSWORD_ITERATIONS }
        clearUserFailures(latest, username)
        return createSession(latest, current)
      }))
    })
  }).then(session => {
    if (!session) throw new ApiError('Неверный логин или пароль.')
    return session
  })
}

export const handlers = [
  http.post('/api/register', ({ request }) => readJson(request).then(credentials).then(({ username, password }) => {
    return mutateDatabase(data => Promise.resolve(reserveRegistration(data))).then(allowed => {
      if (!allowed) throw new ApiError('Слишком много регистраций. Попробуйте через 15 минут.')
      const salt = randomSecret()
      return hashPassword(password, salt).then(passwordHash => mutateDatabase(data => {
        if (data.users.some(user => user.username.toLowerCase() === username.toLowerCase())) throw new ApiError('Такой логин уже зарегистрирован.')
        const user = { id: crypto.randomUUID(), username, salt, passwordHash, iterations: PASSWORD_ITERATIONS }
        data.users.push(user)
        return createSession(data, user)
      }))
    })
  }).then(session => HttpResponse.json(session)).catch(failure)),
  http.post('/api/login', ({ request }) => readJson(request).then(credentials)
    .then(({ username, password }) => login(username, password)).then(session => HttpResponse.json(session)).catch(failure)),
  http.get('/api/session', ({ request }) => readDatabase().then(data => authorize(request, data))
    .then(session => HttpResponse.json(session)).catch(failure)),
  http.post('/api/logout', ({ request }) => mutateDatabase(data => authorize(request, data).then(session => hashToken(session.token))
    .then(tokenHash => { data.sessions = data.sessions.filter(item => item.tokenHash !== tokenHash) }))
    .then(() => HttpResponse.json({ ok: true })).catch(failure)),
  http.get('/api/bookings', ({ request }) => readDatabase().then(data => authorize(request, data).then(() => {
    const date = new URL(request.url).searchParams.get('date') ?? ''
    if (!validDate(date)) throw new ApiError('Некорректная дата.', 409, { date: 'Укажите корректную дату.' })
    return HttpResponse.json(data.bookings.filter(item => item.date === date))
  })).catch(failure)),
  http.get('/api/bookings/mine', ({ request }) => readDatabase().then(data => authorize(request, data).then(session =>
    HttpResponse.json(data.bookings.filter(item => item.userId === session.userId)),
  )).catch(failure)),
  http.get('/api/availability', ({ request }) => readDatabase().then(data => authorize(request, data).then(session => {
    const params = new URL(request.url).searchParams
    const date = params.get('date') ?? ''
    const roomId = params.get('roomId') ?? ''
    const duration = Number(params.get('duration'))
    const excludeId = params.get('excludeId')
    if (!validDate(date) || !rooms.some(room => room.id === roomId) || !Number.isInteger(duration) || duration < 30 || duration > 120)
      throw new ApiError('Некорректные параметры поиска свободного времени.')
    if (excludeId && !data.bookings.some(item => item.id === excludeId && item.userId === session.userId))
      throw new ApiError('Нет доступа к брони.')
    const bookings = data.bookings.filter(item => item.roomId === roomId && item.id !== excludeId)
    const now = Date.now()
    for (let offset = 0; offset <= 7; offset++) {
      const day = addDays(date, offset)
      const slot = availableSlot(day, bookings, duration, now)
      if (slot) return HttpResponse.json({ slot })
    }
    return HttpResponse.json({ slot: null })
  })).catch(failure)),
  http.post('/api/bookings', ({ request }) => readJson(request).then(bookingInput).then(input => mutateDatabase(data =>
    authorize(request, data).then(session => {
      checkBooking(input, data)
      const booking = { ...input, id: crypto.randomUUID(), userId: session.userId, username: session.username }
      data.bookings.push(booking)
      return booking
    }),
  )).then(booking => HttpResponse.json(booking, { status: 201 })).catch(failure)),
  http.patch('/api/bookings/:id', ({ request, params }) => readJson(request).then(bookingInput).then(input => mutateDatabase(data =>
    authorize(request, data).then(session => {
      const index = data.bookings.findIndex(item => item.id === params.id)
      const booking = data.bookings[index]
      if (!booking || booking.userId !== session.userId) throw new ApiError('Нет доступа к брони.')
      checkBooking(input, data, booking.id)
      const updated = { ...booking, ...input }
      data.bookings[index] = updated
      return updated
    }),
  )).then(booking => HttpResponse.json(booking)).catch(failure)),
  http.delete('/api/bookings/:id', ({ request, params }) => mutateDatabase(data => authorize(request, data).then(session => {
    const booking = data.bookings.find(item => item.id === params.id)
    if (!booking || booking.userId !== session.userId) throw new ApiError('Нет доступа к брони.')
    data.bookings = data.bookings.filter(item => item.id !== params.id)
  })).then(() => HttpResponse.json({ ok: true })).catch(failure)),
]
