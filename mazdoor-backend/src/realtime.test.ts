import http from 'node:http'
import { Server } from 'socket.io'
import { io, type Socket } from 'socket.io-client'
import { registerRealtimeServer } from './realtime.js'
import prisma from './config/db.js'
import { createToken } from './services/tokenService.js'
jest.mock('./config/db.js', () => ({ __esModule: true, default: {
  user: { findUnique: jest.fn(), findMany: jest.fn() }, job: { findUnique: jest.fn() }, block: { findFirst: jest.fn() },
} }))
const mock = prisma as unknown as Record<string, any>
let server: Server
let httpServer: http.Server
let url: string
const clients: Socket[] = []
const user = (id: string) => ({ id, role: 'CUSTOMER', phone: '+919876543210', isBlocked: false })
beforeAll(async () => {
  httpServer = http.createServer()
  server = new Server(httpServer)
  registerRealtimeServer(server)
  await new Promise<void>(resolve => httpServer.listen(0, '127.0.0.1', resolve))
  url = 'http://127.0.0.1:' + (httpServer.address() as import('node:net').AddressInfo).port
})
beforeEach(() => {
  jest.resetAllMocks()
  mock.user.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) => user(where.id))
  mock.user.findMany.mockResolvedValue([user('customer'), user('worker')])
  mock.job.findUnique.mockResolvedValue({ id: 'job', customerId: 'customer', worker: { userId: 'worker' } })
  mock.block.findFirst.mockResolvedValue(null)
})
afterEach(() => { clients.splice(0).forEach(client => client.disconnect()) })
afterAll(async () => { await new Promise<void>(resolve => server.close(() => resolve())) })
function connect(id?: string): Promise<Socket> {
  const socket = io(url, { transports: ['websocket'], reconnection: false, auth: id ? { token: createToken(user(id)) } : {} })
  clients.push(socket)
  return new Promise((resolve, reject) => { socket.once('connect', () => resolve(socket)); socket.once('connect_error', reject) })
}
function emit(socket: Socket, event: string, payload: unknown): Promise<{ ok: boolean }> {
  return new Promise((resolve, reject) => socket.timeout(2000).emit(event, payload, (error: Error | null, result: { ok: boolean }) => error ? reject(error) : resolve(result)))
}
it('rejects unauthenticated connections', async () => {
  await expect(connect()).rejects.toThrow('Unauthorized')
})
it('denies outsiders access to rooms and messages', async () => {
  const socket = await connect('outsider')
  expect(await emit(socket, 'job:subscribe', 'job')).toEqual(expect.objectContaining({ ok: false }))
  expect(await emit(socket, 'chat:message', { jobId: 'job', text: 'Hello' })).toEqual(expect.objectContaining({ ok: false }))
})
it('delivers authorized messages with the account identity', async () => {
  const worker = await connect('worker')
  const customer = await connect('customer')
  const received = new Promise<{ senderId: string; text: string }>(resolve => worker.once('chat:message', resolve))
  expect(await emit(customer, 'chat:message', { jobId: 'job', text: 'Hello' })).toEqual({ ok: true })
  expect(await received).toEqual(expect.objectContaining({ senderId: 'customer', text: 'Hello' }))
})
it('rechecks blocking after a socket has already joined', async () => {
  const socket = await connect('customer')
  expect(await emit(socket, 'job:subscribe', 'job')).toEqual({ ok: true })
  mock.block.findFirst.mockResolvedValue({ id: 'block' })
  expect(await emit(socket, 'chat:message', { jobId: 'job', text: 'Hello' })).toEqual(expect.objectContaining({ ok: false }))
})
it('rejects malformed and oversized messages', async () => {
  const socket = await connect('customer')
  expect((await emit(socket, 'chat:message', { jobId: 'job', text: 'x'.repeat(2001) })).ok).toBe(false)
  expect((await emit(socket, 'chat:message', null)).ok).toBe(false)
})

