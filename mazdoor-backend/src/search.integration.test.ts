import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import request from 'supertest'
import { createApp } from './index.js'
import prisma from './config/db.js'
import type { Prisma } from '@prisma/client'
jest.mock('./config/db.js', () => ({ __esModule: true, default: { $queryRaw: jest.fn() } }))
let db: PGlite
beforeAll(async () => {
  db = new PGlite()
  await db.exec(readFileSync('prisma/migrations/20261031220000_baseline_existing/migration.sql', 'utf8'))
  await db.exec(readFileSync('prisma/migrations/20261031230000_platform_upgrade/migration.sql', 'utf8'))
  for (let i = 0; i < 26; i++) {
    const id = 'worker-' + String(i).padStart(2, '0')
    await db.query(`INSERT INTO "User" (id, phone, name, role, "updatedAt") VALUES ($1,$2,$3,'WORKER',now())`, [id, '+9190000000' + String(i).padStart(2, '0'), id])
    await db.query(`INSERT INTO "WorkerProfile" (id,"userId",category,location,"dailyRate",latitude,longitude,available,"updatedAt") VALUES ($1,$2,'Plumber','Delhi',500,$3,$4,$5,now())`, ['profile-' + id, id, i < 22 ? 10 : 28.61, i < 22 ? 10 : 77.21, i % 2 === 0])
  }
  ;(prisma.$queryRaw as jest.Mock).mockImplementation(async (sql: Prisma.Sql) => (await db.query(sql.text, sql.values)).rows)
}, 30000)
afterAll(async () => { await db?.close() })
it('finds nearby workers beyond the first ID page', async () => {
  const result = await request(createApp()).get('/api/workers?lat=28.61&lng=77.21&radiusKm=10&limit=2')
  expect(result.status).toBe(200)
  expect(result.body.workers.map((w: { id: string }) => w.id)).toEqual(['worker-22', 'worker-24'])
  expect(result.body.pagination.hasMore).toBe(true)
})
it('walks ranked pages without duplicates or omissions', async () => {
  const app = createApp()
  let cursor: string | null = null
  const ids: string[] = []
  do {
    const response = await request(app).get('/api/workers').query({ limit: 3, ...(cursor ? { cursor } : {}) })
    expect(response.status).toBe(200)
    ids.push(...response.body.workers.map((w: { id: string }) => w.id))
    cursor = response.body.pagination.nextCursor
  } while (cursor)
  expect(ids.length).toBe(26)
  expect(new Set(ids).size).toBe(26)
  expect(ids.slice(0, 3)).toEqual(['worker-00', 'worker-02', 'worker-04'])
})
it('rejects malformed coordinates and cursors reused with different filters', async () => {
  const app = createApp()
  expect((await request(app).get('/api/workers?lat=91&lng=10')).status).toBe(400)
  const first = await request(app).get('/api/workers?limit=2')
  expect((await request(app).get('/api/workers').query({ limit: 2, category: 'Painter', cursor: first.body.pagination.nextCursor })).status).toBe(400)
})

