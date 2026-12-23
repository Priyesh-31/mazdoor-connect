import express from 'express'
import cors from 'cors'
import request from 'supertest'
import { frontendCors } from './cors.js'

function app(env: NodeJS.ProcessEnv) {
  return express().use(cors(frontendCors(env))).get('/health', (_req, res) => res.json({ status: 'ok' }))
}

describe('frontend origins', () => {
  it.each(['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:4173', 'http://127.0.0.1:4173'])('allows the local development origin %s', async origin => {
    const response = await request(app({ NODE_ENV: 'development' })).options('/health')
      .set('Origin', origin).set('Access-Control-Request-Method', 'GET')
    expect(response.status).toBe(204)
    expect(response.headers['access-control-allow-origin']).toBe(origin)
    expect(response.headers['access-control-allow-credentials']).toBe('true')
    expect(response.headers.vary).toContain('Origin')
  })

  it.each(['http://localhost:5174', 'https://unrelated.example'])('does not allow the unrelated origin %s', async origin => {
    const response = await request(app({ NODE_ENV: 'development' })).get('/health').set('Origin', origin)
    expect(response.headers['access-control-allow-origin']).toBeUndefined()
  })

  it('uses only the configured origin in production', async () => {
    const server = app({ NODE_ENV: 'production', FRONTEND_URL: 'https://mazdoor.example/' })
    const accepted = await request(server).get('/health').set('Origin', 'https://mazdoor.example')
    expect(accepted.headers['access-control-allow-origin']).toBe('https://mazdoor.example')
    for (const origin of ['http://localhost:5173', 'http://127.0.0.1:4173', 'https://mazdoor.example.attacker.example']) {
      const rejected = await request(server).get('/health').set('Origin', origin)
      expect(rejected.headers['access-control-allow-origin']).toBeUndefined()
    }
  })
})
