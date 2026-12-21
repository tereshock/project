import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { setupServer } from 'msw/node'
import { nextTick, watch } from 'vue'

test('registration, booking lifecycle, conflicts and ownership', async () => {
  const storage = new Map()
  Object.defineProperty(globalThis, 'location', { configurable: true, value: new URL('http://localhost/') })
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: key => storage.delete(key),
  } })
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true }, appType: 'custom',
    resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
  })
  let server
  try {
    const { handlers } = await vite.ssrLoadModule('/src/mocks/handlers.ts')
    const { freeMinutes, availableSlot, bookingDisplayDate } = await vite.ssrLoadModule('/src/helpers/dates.ts')
    assert.equal(bookingDisplayDate(Date.parse('2099-01-15T17:59:59+03:00')), '2099-01-15')
    assert.equal(bookingDisplayDate(Date.parse('2099-01-15T18:00:00+03:00')), '2099-01-16')
    assert.equal(bookingDisplayDate(Date.parse('2099-12-31T23:00:00+03:00')), '2100-01-01')
    assert.equal(bookingDisplayDate(Date.parse('2099-01-16T08:00:00+03:00')), '2099-01-16')
    const { credentialErrors, bookingErrors } = await vite.ssrLoadModule('/src/helpers/validation.ts')
    const { safeReturnPath } = await vite.ssrLoadModule('/src/helpers/navigation.ts')
    assert.equal(safeReturnPath('/my-bookings'), '/my-bookings')
    assert.equal(safeReturnPath('https://example.com'), '/rooms')
    assert.equal(safeReturnPath('//example.com'), '/rooms')
    assert.equal(safeReturnPath(['/my-bookings']), '/rooms')
    assert.ok(credentialErrors('', '').username)
    assert.ok(credentialErrors('alice', '        ').password)
    assert.deepEqual(credentialErrors('alice', 'password123'), {})
    assert.ok(bookingErrors({ roomId: 'missing', date: '2026-02-30', start: '25:00', end: '08:00', title: 'x'.repeat(101) }).date)
    const { notify, notifications } = await vite.ssrLoadModule('/src/composables/notifications.ts')
    const delivered = []
    const stop = watch(notifications, messages => delivered.push(...messages))
    notify('Проверка уведомления')
    await nextTick()
    assert.equal(delivered[0].detail, 'Проверка уведомления')
    stop()
    const sample = { date: '2099-01-15', start: '10:00', end: '11:00' }
    assert.equal(freeMinutes(sample.date, [sample], Date.parse('2099-01-15T08:00:00+03:00')), 480)
    assert.equal(freeMinutes(sample.date, [sample], Date.parse('2099-01-15T10:30:00+03:00')), 420)
    assert.equal(freeMinutes(sample.date, [sample], Date.parse('2099-01-15T19:00:00+03:00')), 0)
    assert.equal(freeMinutes(sample.date, [sample, { ...sample, start: '10:30', end: '11:30' }], Date.parse('2099-01-15T08:00:00+03:00')), 450)
    const beforeOpening = Date.parse('2099-01-15T08:00:00+03:00')
    assert.deepEqual(availableSlot(sample.date, [sample], 90, beforeOpening),
      { date: sample.date, start: '11:00', end: '12:30' })
    assert.equal(availableSlot(sample.date, [], 30, Date.parse('2099-01-15T17:31:00+03:00')), null)
    assert.deepEqual(availableSlot(sample.date, [], 30, Date.parse('2099-01-15T10:00:20+03:00')),
      { date: sample.date, start: '10:01', end: '10:31' })
    server = setupServer(...handlers)
    server.listen({ onUnhandledFrame: 'error' })
    const call = (path, method = 'GET', body, token) => fetch('http://localhost/api' + path, {
      method,
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    })
    const register = async username => {
      const response = await call('/register', 'POST', { username, password: 'password123' })
      assert.equal(response.status, 200)
      return response.json()
    }
    const invalid = await call('/login', 'POST', { username: '', password: 'short' })
    assert.equal(invalid.status, 409)
    const invalidBody = await invalid.json()
    assert.ok(invalidBody.fields.username && invalidBody.fields.password)
    const malformed = await fetch('http://localhost/api/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{',
    })
    assert.equal(malformed.status, 409)
    assert.match((await malformed.json()).message, /JSON/)
    assert.equal((await call('/register', 'POST', { username: 'test', password: 'password123', role: 'admin' })).status, 409)
    const first = await register('alice')
    const second = await register('bob')
    assert.ok(first.expiresAt > Date.now() && first.expiresAt <= Date.now() + 3600000)
    const date = '2099-01-15'
    const input = { roomId: 'atlas', date, start: '10:00', end: '11:00', title: 'Встреча' }
    assert.equal((await call('/bookings?date=' + date)).status, 409)
    const created = await call('/bookings', 'POST', input, first.token)
    assert.equal(created.status, 201)
    const booking = await created.json()
    assert.equal((await call('/bookings', 'POST', input, second.token)).status, 409)
    assert.equal((await call('/bookings', 'POST', { ...input, start: '11:00', end: '12:00' }, second.token)).status, 201)
    const availability = `/availability?roomId=atlas&date=${date}&duration=90`
    assert.equal((await call(availability)).status, 409)
    assert.equal((await call(availability + '&excludeId=' + booking.id, 'GET', undefined, second.token)).status, 409)
    assert.deepEqual((await (await call(availability, 'GET', undefined, first.token)).json()).slot,
      { date, start: '12:00', end: '13:30' })
    assert.deepEqual((await (await call(availability + '&excludeId=' + booking.id, 'GET', undefined, first.token)).json()).slot,
      { date, start: '09:00', end: '10:30' })
    assert.equal((await call(`/availability?roomId=atlas&date=${date}&duration=999`, 'GET', undefined, first.token)).status, 409)
    assert.equal((await call('/bookings/' + booking.id, 'PATCH', input, first.token)).status, 200)
    assert.equal((await call('/bookings/' + booking.id, 'DELETE', undefined, second.token)).status, 409)
    assert.equal((await call('/bookings', 'POST', { ...input, start: '08:00' }, first.token)).status, 409)
    assert.equal((await call('/bookings', 'POST', { ...input, date: '2000-01-01' }, first.token)).status, 409)
    assert.equal((await (await call('/bookings?date=' + date, 'GET', undefined, first.token)).json()).length, 2)
    const mine = await (await call('/bookings/mine', 'GET', undefined, first.token)).json()
    assert.equal(mine.length, 1)
    assert.equal(mine[0].id, booking.id)
    assert.ok(mine.every(item => item.userId === first.userId))
    assert.equal((await call('/bookings/mine')).status, 409)
    assert.equal((await call('/bookings/' + booking.id, 'DELETE', undefined, first.token)).status, 200)
    assert.equal((await call('/logout', 'POST', undefined, first.token)).status, 200)
    assert.equal((await call('/session', 'GET', undefined, first.token)).status, 409)
    assert.equal((await call('/login', 'POST', { username: 'alice', password: 'password123' })).status, 200)
    assert.ok([...storage.values()].some(value => value.includes('passwordHash') && !value.includes('password123')))
    const key = 'meeting-room-db-v1'
    const database = JSON.parse(storage.get(key))
    assert.ok(database.sessions.every(item => /^[a-f0-9]{64}$/.test(item.tokenHash) && !('token' in item)))
    assert.equal((await call('/session', 'GET', undefined, database.sessions[0].tokenHash)).status, 409)
    const { hashPassword, LEGACY_PASSWORD_ITERATIONS, PASSWORD_ITERATIONS } = await vite.ssrLoadModule('/src/mocks/crypto.ts')
    const legacyUser = { id: 'legacy-id', username: 'legacy', salt: 'legacy-salt',
      passwordHash: await hashPassword('password123', 'legacy-salt', LEGACY_PASSWORD_ITERATIONS) }
    const legacyToken = 'a'.repeat(64)
    database.users.push(legacyUser)
    database.sessions.push({ token: legacyToken, userId: legacyUser.id, username: legacyUser.username, expiresAt: Date.now() + 60000 })
    storage.set(key, JSON.stringify(database))
    assert.equal((await call('/session', 'GET', undefined, legacyToken)).status, 200)
    assert.ok(!storage.get(key).includes(legacyToken))
    assert.equal((await call('/login', 'POST', { username: 'legacy', password: 'password123' })).status, 200)
    assert.equal(JSON.parse(storage.get(key)).users.find(item => item.id === legacyUser.id).iterations, PASSWORD_ITERATIONS)
    assert.equal((await call('/register', 'POST', { username: 'huge', password: 'x'.repeat(5000) })).status, 409)
    for (let i = 0; i < 5; i++)
      assert.equal((await call('/login', 'POST', { username: 'alice', password: 'wrong-password' })).status, 409)
    const blocked = await call('/login', 'POST', { username: 'alice', password: 'password123' })
    assert.match((await blocked.json()).message, /попыток/)
  } finally {
    server?.close()
    await vite.close()
  }
})
