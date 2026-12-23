import type { Request, Response } from 'express'
import { z } from 'zod'
import prisma from '../config/db.js'
import { assertTransition } from '../domain/jobState.js'
import { assertInteractionAllowed } from '../domain/access.js'
import { HttpError } from '../http.js'
import { emitUserEvent } from '../realtime.js'

export async function createJob(req: Request, res: Response) {
  const data = z.object({
    workerId: z.string().min(1), title: z.string().trim().min(5).max(200),
    description: z.string().max(1000).optional(), agreedRate: z.number().int().positive().optional(),
    scheduledAt: z.string().datetime({ offset: true }).optional(),
  }).parse(req.body)
  const job = await prisma.$transaction(async tx => {
    const worker = await tx.workerProfile.findUnique({ where: { userId: data.workerId } })
    if (!worker) throw new HttpError(404, 'Worker not found.')
    await assertInteractionAllowed(req.user.id, data.workerId, tx)
    if (!worker.available) throw new HttpError(409, 'Worker is currently unavailable.')
    const created = await tx.job.create({
      data: { title: data.title, description: data.description, agreedRate: data.agreedRate ?? worker.dailyRate, scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : null, customerId: req.user.id, workerId: worker.id },
      include: { customer: { select: { name: true } }, worker: { include: { user: { select: { name: true } } } } },
    })
    await tx.notification.create({ data: { userId: data.workerId, type: 'JOB_CREATED', payload: { jobId: created.id, title: created.title } } })
    return created
  })
  emitUserEvent(data.workerId, 'notifications:changed', { jobId: job.id })
  res.status(201).json({ message: 'Job request sent!', job })
}
export async function getMyJobs(req: Request, res: Response) {
  const jobs = await prisma.job.findMany({
    where: req.user.role === 'CUSTOMER' ? { customerId: req.user.id } : { worker: { userId: req.user.id } },
    include: { review: true, customer: { select: { name: true } }, worker: { include: { user: { select: { name: true } } } } },
    orderBy: { createdAt: 'desc' },
  })
  res.json({ jobs })
}
export async function updateJobStatus(req: Request, res: Response) {
  const { status } = z.object({ status: z.enum(['ACCEPTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']) }).parse(req.body)
  const result = await prisma.$transaction(async tx => {
    const job = await tx.job.findUnique({ where: { id: String(req.params.id) }, include: { worker: true } })
    if (!job) throw new HttpError(404, 'Job not found.')
    if (job.worker.userId !== req.user.id) throw new HttpError(403, 'Not your job.')
    await assertInteractionAllowed(job.customerId, req.user.id, tx)
    if (job.status === status) return { job, changed: false }
    try { assertTransition(job.status, status) } catch { throw new HttpError(409, 'Invalid job transition.') }
    const changed = await tx.job.updateMany({
      where: { id: job.id, status: job.status },
      data: { status, ...(status === 'COMPLETED' ? { completedAt: new Date() } : {}) },
    })
    if (!changed.count) {
      const current = await tx.job.findUniqueOrThrow({ where: { id: job.id } })
      if (current.status === status) return { job: current, changed: false }
      throw new HttpError(409, 'Job changed. Refresh and retry.')
    }
    const updated = await tx.job.findUniqueOrThrow({ where: { id: job.id } })
    await tx.notification.create({ data: { userId: job.customerId, type: 'JOB_STATUS_UPDATED', payload: { jobId: job.id, status } } })
    return { job: updated, changed: true }
  })
  if (result.changed) emitUserEvent(result.job.customerId, 'notifications:changed', { jobId: result.job.id })
  res.json({ message: 'Job status updated!', job: result.job })
}
export async function submitReview(req: Request, res: Response) {
  const { jobId, rating, comment } = z.object({ jobId: z.string().min(1), rating: z.number().int().min(1).max(5), comment: z.string().max(500).optional() }).parse(req.body)
  const review = await prisma.$transaction(async tx => {
    const job = await tx.job.findUnique({ where: { id: jobId }, include: { worker: true } })
    if (!job) throw new HttpError(404, 'Job not found.')
    if (job.customerId !== req.user.id) throw new HttpError(403, 'Not your job.')
    if (job.status !== 'COMPLETED') throw new HttpError(409, 'Only completed jobs can be reviewed.')
    await assertInteractionAllowed(req.user.id, job.worker.userId, tx)
    // Serialize reviews per worker so concurrent reviews cannot lose an aggregate update.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${job.worker.userId}))`
    const created = await tx.review.create({ data: { jobId, rating, comment, workerId: job.worker.userId, customerId: req.user.id } })
    const aggregate = await tx.review.aggregate({ where: { workerId: job.worker.userId }, _avg: { rating: true }, _count: { rating: true } })
    await tx.workerProfile.update({ where: { id: job.workerId }, data: { ratingAvg: aggregate._avg.rating || 0, reviewCount: aggregate._count.rating } })
    await tx.notification.create({ data: { userId: job.worker.userId, type: 'REVIEW_SUBMITTED', payload: { jobId, rating } } })
    return created
  })
  emitUserEvent(review.workerId, 'notifications:changed', { jobId })
  res.status(201).json({ message: 'Review submitted.', review })
}

