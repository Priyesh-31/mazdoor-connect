import request from 'supertest'
import { createApp } from './index.js'
import prisma from './config/db.js'

jest.mock('./config/db.js', () => ({ __esModule: true, default: { $queryRaw: jest.fn() } }))

describe('API health', () => {
  it('reports the service status without requiring authentication', async () => {
    const response = await request(createApp()).get('/health')

    expect(response.status).toBe(200)
    expect(response.body.status).toBe('ok')
  })

  it('serves the OpenAPI documentation UI', async () => {
    const response = await request(createApp()).get('/api/docs/')

    expect(response.status).toBe(200)
    expect(response.text).toContain('Swagger UI')
  })

  it('reports readiness only after checking the database', async () => {
    jest.mocked(prisma.$queryRaw).mockResolvedValue([{ value: 1 }])
    const response = await request(createApp()).get('/ready')
    expect(response.status).toBe(200)
    expect(response.body).toEqual({ status: 'ready', database: 'up', redis: 'disabled' })
    expect(response.headers['cache-control']).toBe('no-store')
  })

  it('returns 503 for dependency failure while liveness remains available', async () => {
    jest.mocked(prisma.$queryRaw).mockRejectedValue(new Error('private database error'))
    const app = createApp()
    const response = await request(app).get('/ready')
    expect(response.status).toBe(503)
    expect(response.body.status).toBe('not_ready')
    expect(response.text).not.toContain('private')
    expect((await request(app).get('/health')).status).toBe(200)
  })
})
