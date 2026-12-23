import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import request from 'supertest'
import { Role } from '@prisma/client'
import prisma from './config/db.js'
import { createApp } from './index.js'
import { createToken } from './services/tokenService.js'
import { sendOTP, verifyOTP } from './services/otpService.js'

const app = createApp()
const group = randomUUID()
let serial = 0
const phone = () => '+91' + String(Date.now()).slice(-7) + String(++serial).padStart(3, '0')
const auth = (user: { id: string; phone: string; role: string }) => 'Bearer ' + createToken(user)
async function account(role: Role) {
  return prisma.user.create({ data: {
    phone: phone(), name: 'Integration ' + group, role,
    ...(role === 'WORKER' ? { workerProfile: { create: { category: 'Plumber', location: 'Delhi', dailyRate: 650, latitude: 28.61, longitude: 77.21 } } } : {}),
  }, include: { workerProfile: true } })
}
beforeAll(() => {
  execFileSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], { env: process.env, stdio: 'pipe' })
}, 60000)
afterAll(async () => { await prisma.$disconnect() })

it('registers both roles and completes booking, status, review and notification flows', async () => {
  const customerPhone = phone()
  const workerPhone = phone()
  await sendOTP(customerPhone)
  await sendOTP(workerPhone)
  const customer = await request(app).post('/api/auth/register/customer').send({ phone: customerPhone, otp: '123456', name: 'Customer ' + group })
  const worker = await request(app).post('/api/auth/register/worker').send({ phone: workerPhone, otp: '123456', name: 'Worker ' + group, category: 'Plumber', location: 'Delhi', dailyRate: 650 })
  expect(customer.status).toBe(201)
  expect(worker.status).toBe(201)
  const customerAuth = 'Bearer ' + customer.body.token
  const workerAuth = 'Bearer ' + worker.body.token
  expect((await request(app).get('/api/auth/me').set('Authorization', customerAuth)).status).toBe(200)
  const created = await request(app).post('/api/jobs').set('Authorization', customerAuth).send({ workerId: worker.body.user.id, title: 'Repair bathroom plumbing' })
  expect(created.status).toBe(201)
  expect(created.body.job.agreedRate).toBe(650)
  const id = created.body.job.id
  for (const status of ['ACCEPTED', 'IN_PROGRESS', 'COMPLETED']) {
    expect((await request(app).patch('/api/jobs/' + id + '/status').set('Authorization', workerAuth).send({ status })).status).toBe(200)
  }
  const review = await request(app).post('/api/jobs/reviews').set('Authorization', customerAuth).send({ jobId: id, rating: 5, comment: 'Great work' })
  expect(review.status).toBe(201)
  expect((await request(app).post('/api/jobs/reviews').set('Authorization', customerAuth).send({ jobId: id, rating: 5 })).status).toBe(409)
  const profile = await prisma.workerProfile.findUniqueOrThrow({ where: { userId: worker.body.user.id } })
  expect(profile.ratingAvg).toBe(5)
  expect(profile.reviewCount).toBe(1)
  const refreshed = await request(app).get('/api/jobs/my').set('Authorization', customerAuth)
  expect(refreshed.body.jobs.find((job: { id: string }) => job.id === id).review.id).toBe(review.body.review.id)
  const notifications = await request(app).get('/api/notifications').set('Authorization', workerAuth)
  expect(notifications.body.notifications.map((n: { type: string }) => n.type)).toEqual(expect.arrayContaining(['JOB_CREATED', 'REVIEW_SUBMITTED']))
  const notificationId = notifications.body.notifications[0].id
  expect((await request(app).patch('/api/notifications/' + notificationId + '/read').set('Authorization', customerAuth)).status).toBe(404)
  expect((await request(app).patch('/api/notifications/' + notificationId + '/read').set('Authorization', workerAuth)).status).toBe(200)
  expect((await request(app).patch('/api/notifications/read-all').set('Authorization', workerAuth)).status).toBe(200)
})

it('allows only one concurrent consumption and preserves failed-attempt limits', async () => {
  const number = phone()
  await sendOTP(number)
  const results = await Promise.all([verifyOTP(number, '123456'), verifyOTP(number, '123456')])
  expect(results.filter(result => result.valid)).toHaveLength(1)
  await sendOTP(number)
  await Promise.all(Array.from({ length: 8 }, () => verifyOTP(number, '000000')))
  expect((await verifyOTP(number, '123456')).valid).toBe(false)
  const challenge = await prisma.oTP.findFirstOrThrow({ where: { phone: number }, orderBy: { createdAt: 'desc' } })
  expect(challenge.attempts).toBe(5)
  expect(challenge.used).toBe(true)
})

it('does not duplicate side effects during concurrent status retries', async () => {
  const customer = await account('CUSTOMER')
  const worker = await account('WORKER')
  const job = await prisma.job.create({ data: { title: 'Concurrent status test', customerId: customer.id, workerId: worker.workerProfile!.id, status: 'IN_PROGRESS' } })
  const results = await Promise.all(Array.from({ length: 4 }, () => request(app).patch('/api/jobs/' + job.id + '/status').set('Authorization', auth(worker)).send({ status: 'COMPLETED' })))
  expect(results.map(result => result.status)).toEqual([200, 200, 200, 200])
  const completed = await prisma.job.findUniqueOrThrow({ where: { id: job.id } })
  expect(results.every(result => result.body.job.completedAt === completed.completedAt!.toISOString())).toBe(true)
  expect(await prisma.notification.count({ where: { userId: customer.id, type: 'JOB_STATUS_UPDATED' } })).toBe(1)
})

it('rolls back job creation when notification insertion fails', async () => {
  const customer = await account('CUSTOMER')
  const worker = await account('WORKER')
  // A transaction-local failure injected by a real database trigger.
  await prisma.$executeRawUnsafe(`CREATE FUNCTION fail_test_notification() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Injected notification failure'; END $$`)
  await prisma.$executeRawUnsafe(`CREATE TRIGGER fail_test_notification BEFORE INSERT ON "Notification" FOR EACH ROW EXECUTE FUNCTION fail_test_notification()`)
  try {
    expect((await request(app).post('/api/jobs').set('Authorization', auth(customer)).send({ workerId: worker.id, title: 'Must roll back' })).status).toBe(500)
    expect(await prisma.job.count({ where: { customerId: customer.id } })).toBe(0)
  } finally {
    await prisma.$executeRawUnsafe('DROP TRIGGER fail_test_notification ON "Notification"')
    await prisma.$executeRawUnsafe('DROP FUNCTION fail_test_notification()')
  }
})

it('enforces peer blocks and account bans through real persisted records', async () => {
  const customer = await account('CUSTOMER')
  const worker = await account('WORKER')
  expect((await request(app).post('/api/safety/blocks/' + customer.id).set('Authorization', auth(worker))).status).toBe(204)
  expect((await request(app).post('/api/jobs').set('Authorization', auth(customer)).send({ workerId: worker.id, title: 'Blocked booking' })).status).toBe(403)
  expect((await request(app).delete('/api/safety/blocks/' + customer.id).set('Authorization', auth(worker))).status).toBe(204)
  await prisma.user.update({ where: { id: customer.id }, data: { isBlocked: true } })
  expect((await request(app).get('/api/auth/me').set('Authorization', auth(customer))).status).toBe(403)
})

it('repairs legacy smoothed ratings with the versioned migration', async () => {
  const worker = await account('WORKER')
  const customer = await account('CUSTOMER')
  const job = await prisma.job.create({ data: { title: 'Legacy rating', customerId: customer.id, workerId: worker.workerProfile!.id, status: 'COMPLETED' } })
  await prisma.review.create({ data: { jobId: job.id, workerId: worker.id, customerId: customer.id, rating: 5 } })
  await prisma.workerProfile.update({ where: { userId: worker.id }, data: { ratingAvg: 4.2, reviewCount: 1 } })
  await prisma.$executeRawUnsafe(readFileSync('prisma/migrations/20261201000000_normalize_ratings/migration.sql', 'utf8'))
  expect((await prisma.workerProfile.findUniqueOrThrow({ where: { userId: worker.id } })).ratingAvg).toBe(5)
})
