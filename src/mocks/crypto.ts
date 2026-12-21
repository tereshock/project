function hex(bytes: Uint8Array): string {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
}

export function randomSecret(): string {
  return hex(crypto.getRandomValues(new Uint8Array(32)))
}

export const PASSWORD_ITERATIONS = 600000
export const LEGACY_PASSWORD_ITERATIONS = 210000

export function hashPassword(password: string, salt: string, iterations = PASSWORD_ITERATIONS): Promise<string> {
  const encoder = new TextEncoder()
  return crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
    .then(key => crypto.subtle.deriveBits({
      name: 'PBKDF2', salt: encoder.encode(salt), iterations, hash: 'SHA-256',
    }, key, 256))
    .then(bits => hex(new Uint8Array(bits)))
}

export function hashToken(token: string): Promise<string> {
  return crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
    .then(digest => hex(new Uint8Array(digest)))
}

export function equalHash(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}
