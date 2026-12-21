import { parseFieldErrors, type FieldErrors } from '@/helpers/validation'

export class RequestError extends Error {
  constructor(message: string, public status: number, public fields: FieldErrors = {}) { super(message) }
}

let bearer = ''
let unauthorized: (() => void) | undefined
export function setBearer(token: string) { bearer = token }
export function onUnauthorized(handler: () => void) { unauthorized = handler }

export function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  const sentToken = path === '/login' || path === '/register' ? '' : bearer
  if (sentToken) headers.Authorization = `Bearer ${sentToken}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  return fetch(`/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
    .then(response => response.json().catch(() => {
      throw new RequestError('Сервер вернул некорректный ответ.', response.status)
    }).then((data: unknown) => {
      if (!response.ok) {
        if (typeof data === 'object' && data !== null && 'code' in data && data.code === 'SESSION_EXPIRED' && sentToken && sentToken === bearer) unauthorized?.()
        const message = typeof data === 'object' && data !== null && 'message' in data ? String(data.message) : 'Ошибка запроса.'
        const fields = typeof data === 'object' && data !== null && 'fields' in data ? parseFieldErrors(data.fields) : {}
        throw new RequestError(message, response.status, fields)
      }
      return data as T
    })).catch((error: unknown) => {
      if (error instanceof RequestError) throw error
      throw new RequestError('Не удалось выполнить запрос. Проверьте соединение и повторите попытку.', 0)
    })
}
