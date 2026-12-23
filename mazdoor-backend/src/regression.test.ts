import request from 'supertest'
import { Prisma } from '@prisma/client'
import { createApp } from './index.js'
import prisma from './config/db.js'
import { createToken } from './services/tokenService.js'
import { validateEnvironment } from './config/environment.js'
jest.mock('./config/db.js', () => ({
  __esModule: true, default: {
    user: { findUnique: jest.fn(), findMany: jest.fn() },
    block: { findFirst: jest.fn(), findMany: jest.fn(), upsert: jest.fn() },
    workerProfile: { findUnique: jest.fn() },
    job: { create: jest.fn(), findUnique: jest.fn(), findUniqueOrThrow: jest.fn(), updateMany: jest.fn(), findMany: jest.fn() },
    notification: { create: jest.fn(), findMany: jest.fn() },
    report: { create: jest.fn() },
    $transaction: jest.fn(), $queryRaw: jest.fn(),
  },
}))
const mock = prisma as unknown as Record<string, any>
const customer = { id: 'customer', name: 'Customer', phone: '+919876543210', role: 'CUSTOMER', isBlocked: false }
const worker = { id: 'worker', name: 'Worker', phone: '+919876543211', role: 'WORKER', isBlocked: false }
const token = (user = customer) => 'Bearer ' + createToken(user)
beforeEach(() => {
  jest.resetAllMocks()
  mock.user.findUnique.mockResolvedValue(customer)
  mock.user.findMany.mockResolvedValue([customer, worker])
  mock.block.findFirst.mockResolvedValue(null)
  mock.$transaction.mockImplementation((action: (tx: unknown) => unknown) => action(mock))
})
it('returns 403 for a banned account without running the query', async () => {
  mock.user.findUnique.mockResolvedValue({ ...customer, isBlocked: true })
  expect((await request(createApp()).get('/api/jobs/my').set('Authorization', token())).status).toBe(403)
  expect(mock.job.findMany).not.toHaveBeenCalled()
})
it('does not misreport database failures as invalid credentials', async () => {
  mock.user.findUnique.mockRejectedValue(new Prisma.PrismaClientInitializationError('offline', '5.22'))
  expect((await request(createApp()).get('/api/jobs/my').set('Authorization', token())).status).toBe(503)
})
it('forwards asynchronous validation failures as 400', async () => {
  const response = await request(createApp()).post('/api/safety/reports').set('Authorization', token()).send({ userId: 'worker', reason: 'x' })
  expect(response.status).toBe(400)
  expect(mock.report.create).not.toHaveBeenCalled()
})
it('handles rejected notification queries', async () => {
  mock.notification.findMany.mockRejectedValue(new Error('private database detail'))
  const response = await request(createApp()).get('/api/notifications').set('Authorization', token())
  expect(response.status).toBe(500)
  expect(response.text).not.toContain('private database detail')
})
it('rejects booking when either party blocked the other', async () => {
  mock.workerProfile.findUnique.mockResolvedValue({ id: 'profile', userId: 'worker', available: true })
  mock.block.findFirst.mockResolvedValue({ blockerId: 'worker', blockedId: 'customer' })
  const response = await request(createApp()).post('/api/jobs').set('Authorization', token()).send({ workerId: 'worker', title: 'Repair ceiling' })
  expect(response.status).toBe(403)
  expect(mock.job.create).not.toHaveBeenCalled()
})
it('keeps a completed status retry free of writes and notifications', async () => {
  mock.user.findUnique.mockResolvedValue(worker)
  const job = { id: 'job', status: 'COMPLETED', customerId: 'customer', completedAt: new Date('2026-01-01'), worker: { userId: 'worker' } }
  mock.job.findUnique.mockResolvedValue(job)
  const response = await request(createApp()).patch('/api/jobs/job/status').set('Authorization', token(worker)).send({ status: 'COMPLETED' })
  expect(response.status).toBe(200)
  expect(response.body.job.completedAt).toBe(job.completedAt.toISOString())
  expect(mock.job.updateMany).not.toHaveBeenCalled()
  expect(mock.notification.create).not.toHaveBeenCalled()
})
it('rejects concurrent conflicting status updates without notifying', async () => {
  mock.user.findUnique.mockResolvedValue(worker)
  mock.job.findUnique.mockResolvedValue({ id: 'job', status: 'PENDING', customerId: 'customer', worker: { userId: 'worker' } })
  mock.job.updateMany.mockResolvedValue({ count: 0 })
  mock.job.findUniqueOrThrow.mockResolvedValue({ status: 'CANCELLED' })
  const response = await request(createApp()).patch('/api/jobs/job/status').set('Authorization', token(worker)).send({ status: 'ACCEPTED' })
  expect(response.status).toBe(409)
  expect(mock.notification.create).not.toHaveBeenCalled()
})
it('includes existing reviews in the refreshed job list', async () => {
  mock.job.findMany.mockResolvedValue([])
  await request(createApp()).get('/api/jobs/my').set('Authorization', token())
  expect(mock.job.findMany).toHaveBeenCalledWith(expect.objectContaining({ include: expect.objectContaining({ review: true }) }))
})
it('returns 409 for a unique constraint violation', async () => {
  mock.block.upsert.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('duplicate', { code: 'P2002', clientVersion: '5.22' }))
  const response = await request(createApp()).post('/api/safety/blocks/worker').set('Authorization', token())
  expect(response.status).toBe(409)
})
it('refuses dummy OTP mode in production', () => {
  expect(() => validateEnvironment({ NODE_ENV: 'production', OTP_MODE: 'dummy' })).toThrow('Dummy OTP')
})

