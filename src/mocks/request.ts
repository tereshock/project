const MAX_BODY_BYTES = 4096

export class RequestBodyError extends Error {}

export function readJson(request: Request): Promise<unknown> {
  const length = Number(request.headers.get('Content-Length') ?? 0)
  if (length > MAX_BODY_BYTES) return Promise.reject(new RequestBodyError('Размер запроса превышает 4096 байт.'))
  if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json') || !request.body)
    return Promise.reject(new RequestBodyError('Ожидаются данные в формате JSON.'))
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  function read(): Promise<unknown> {
    return reader.read().then(({ done, value }) => {
      if (done) {
        const bytes = new Uint8Array(size)
        let offset = 0
        for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length }
        try {
          return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) as unknown
        } catch {
          throw new RequestBodyError('Некорректный JSON.')
        }
      }
      size += value.byteLength
      if (size > MAX_BODY_BYTES) {
        reader.cancel().catch(() => undefined)
        throw new RequestBodyError('Размер запроса превышает 4096 байт.')
      }
      chunks.push(value)
      return read()
    })
  }
  return read()
}
