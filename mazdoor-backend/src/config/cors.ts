import type { CorsOptions } from 'cors'

export function frontendCors(env: NodeJS.ProcessEnv = process.env): CorsOptions {
  const origin = new Set([env.FRONTEND_URL?.trim().replace(/\/+$/, '') || 'http://localhost:5173'])
  // Vite development and production-preview URLs. Production uses only FRONTEND_URL.
  if (env.NODE_ENV === 'development') {
    for (const host of ['localhost', '127.0.0.1']) {
      for (const port of [5173, 4173]) origin.add(`http://${host}:${port}`)
    }
  }
  return { origin: [...origin], credentials: true }
}
