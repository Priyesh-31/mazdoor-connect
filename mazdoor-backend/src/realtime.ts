import type { Server } from 'socket.io'
import { z } from 'zod'
import prisma from './config/db.js'
import { verifyToken } from './services/tokenService.js'
import { assertInteractionAllowed } from './domain/access.js'
import { HttpError } from './http.js'

let io: Server | null = null
const jobIdSchema = z.string().min(1).max(128)
const messageSchema = z.object({ jobId: jobIdSchema, text: z.string().trim().min(1).max(2000) }).strict()
type Ack = (result: { ok: boolean; error?: string }) => void

export async function authorizeJob(userId: string, jobId: string) {
  const job = await prisma.job.findUnique({ where: { id: jobId }, include: { worker: true } })
  if (!job || (job.customerId !== userId && job.worker.userId !== userId)) throw new HttpError(403, 'Job access denied.')
  await assertInteractionAllowed(job.customerId, job.worker.userId)
  return job
}
export function registerRealtimeServer(server: Server): void {
  io = server
  server.use(async (socket, next) => {
    try {
      const token = z.string().min(1).parse(socket.handshake.auth.token)
      const { userId } = verifyToken(token)
      const user = await prisma.user.findUnique({ where: { id: userId } })
      if (!user || user.isBlocked) return next(new Error('Unauthorized'))
      socket.data.userId = userId
      next()
    } catch { next(new Error('Unauthorized')) }
  })
  server.on('connection', socket => {
    void socket.join('user:' + socket.data.userId)
    let count = 0
    let windowStart = Date.now()
    function guard() {
      // Also recheck token expiry on every operation.
      verifyToken(socket.handshake.auth.token)
      if (Date.now() - windowStart > 60000) { count = 0; windowStart = Date.now() }
      if (++count > 30) throw new HttpError(429, 'Too many realtime requests.')
    }
    socket.on('job:subscribe', async (input: unknown, ack?: Ack) => {
      try {
        guard()
        const jobId = jobIdSchema.parse(input)
        await authorizeJob(socket.data.userId, jobId)
        await socket.join('job:' + jobId)
        if (typeof ack === 'function') ack({ ok: true })
      } catch { if (typeof ack === 'function') ack({ ok: false, error: 'Job subscription denied.' }) }
    })
    socket.on('chat:message', async (input: unknown, ack?: Ack) => {
      try {
        guard()
        const message = messageSchema.parse(input)
        const job = await authorizeJob(socket.data.userId, message.jobId)
        const payload = { ...message, senderId: socket.data.userId, sentAt: new Date().toISOString() }
        // Re-authorize each recipient; stale job-room membership grants no delivery rights.
        for (const recipient of [job.customerId, job.worker.userId]) {
          for (const peer of await server.in('user:' + recipient).fetchSockets()) {
            try { verifyToken(peer.handshake.auth.token); await authorizeJob(recipient, job.id); peer.emit('chat:message', payload) } catch { /* revoked or blocked */ }
          }
        }
        if (typeof ack === 'function') ack({ ok: true })
      } catch { if (typeof ack === 'function') ack({ ok: false, error: 'Message denied. Check job access or try again later.' }) }
    })
  })
}
export function emitUserEvent(userId: string, event: string, payload: unknown): void {
  if (!io) return
  // Delivery is an optimization; persisted notifications remain the source of truth.
  void (async () => {
    const user = await prisma.user.findUnique({ where: { id: userId } })
    if (!user || user.isBlocked || !io) return
    for (const socket of await io.in('user:' + userId).fetchSockets()) {
      try { verifyToken(socket.handshake.auth.token); socket.emit(event, payload) } catch { socket.disconnect() }
    }
  })().catch(() => { /* clients reconcile notifications on reconnect */ })
}

