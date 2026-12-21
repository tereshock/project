import { cspHashes } from '@vitejs/plugin-legacy'
import type { Plugin } from 'vite'

const policy = [
  "default-src 'self'",
  `script-src 'self' ${cspHashes.map(hash => `'sha256-${hash}'`).join(' ')}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ')

const headers: Record<string, string> = {
  'Content-Security-Policy': `${policy}; frame-ancestors 'none'`,
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
}

export function securityHeaders(): Plugin {
  return {
    name: 'production-security-headers',
    enforce: 'post',
    configurePreviewServer(server) {
      server.middlewares.use((_request, response, next) => {
        for (const [key, value] of Object.entries(headers)) response.setHeader(key, value)
        next()
      })
    },
    generateBundle(_options, bundle) {
      const html = bundle['index.html']
      if (html?.type === 'asset' && typeof html.source === 'string') {
        const meta = `<meta http-equiv="Content-Security-Policy" content="${policy}">`
        html.source = html.source.replace(/<head>/i, `<head>\n    ${meta}`)
      }
      this.emitFile({
        type: 'asset',
        fileName: '_headers',
        source: '/*\n' + Object.entries(headers).map(([key, value]) => `  ${key}: ${value}\n`).join(''),
      })
    },
  }
}
