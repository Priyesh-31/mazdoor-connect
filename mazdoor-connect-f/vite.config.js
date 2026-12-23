import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import process from 'node:process'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'

function offlineShell() {
  let outDir
  return {
    name: 'offline-shell',
    apply: 'build',
    configResolved(config) { outDir = resolve(config.root, config.build.outDir) },
    closeBundle() {
      const assets = readdirSync(resolve(outDir, 'assets')).map(file => '/assets/' + file)
      const files = ['/index.html', '/manifest.webmanifest', '/icon.svg', ...assets]
      const version = createHash('sha256').update(files.map(file => readFileSync(resolve(outDir, '.' + file))).join('')).digest('hex').slice(0, 12)
      const path = resolve(outDir, 'sw.js')
      writeFileSync(path, readFileSync(path, 'utf8').replace("'__PRECACHE__'", JSON.stringify(files)).replace('__VERSION__', version))
    },
  }
}
export default defineConfig(({ command, mode }) => {
  if (command === 'build' && process.env.VERCEL === '1') {
    const env = loadEnv(mode, process.cwd(), 'VITE_')
    if (!['true', 'false'].includes(env.VITE_USE_BACKEND)) {
      throw new Error('Set VITE_USE_BACKEND=true for the live service or false for an explicitly labeled demo before deploying.')
    }
    if (env.VITE_USE_BACKEND === 'true') {
      let api
      try { api = new URL(env.VITE_API_URL) } catch { /* Report the configuration error below. */ }
      if (!api || api.protocol !== 'https:' || api.username || api.password || api.search || api.hash || /^(localhost|127\.|\[::1\])/.test(api.hostname) || !api.pathname.replace(/\/+$/, '').endsWith('/api')) {
        throw new Error('Live deployments require VITE_API_URL to be a public HTTPS API URL ending in /api, without credentials or query parameters.')
      }
    }
  }
  return { plugins: [react(), offlineShell()] }
})
