import type { Request, Response } from 'express'
import prisma from '../config/db.js'
import { z } from 'zod'

export async function listBlocks(req: Request, res: Response) {
  const blocks = await prisma.block.findMany({ where: { blockerId: req.user.id }, include: { blocked: { select: { id: true, name: true } } }, orderBy: { createdAt: 'desc' } })
  res.json({ blocks })
}

export async function listVerificationQueue(_req: Request, res: Response) {
  const workers = await prisma.workerProfile.findMany({ where: { verificationStatus: 'PENDING' }, include: { user: { select: { id: true, name: true } } }, take: 100, orderBy: { createdAt: 'asc' } })
  res.json({ workers })
}

const reportSchema = z.object({
  userId: z.string(),
  reason: z.string().min(5).max(500),
})

export async function createReport(req: Request, res: Response) {
  const data = reportSchema.parse(req.body)
  if (data.userId === req.user.id) {
    return res.status(400).json({ error: 'You cannot report yourself.' })
  }

  const reported = await prisma.user.findUnique({ where: { id: data.userId } })
  if (!reported) return res.status(404).json({ error: 'User not found.' })

  const report = await prisma.report.create({
    data: { reporterId: req.user.id, reportedId: data.userId, reason: data.reason },
  })
  res.status(201).json({ report })
}

export async function blockUser(req: Request, res: Response) {
  const blockedId = z.string().parse(String(req.params.userId))
  if (blockedId === req.user.id) {
    return res.status(400).json({ error: 'You cannot block yourself.' })
  }

  const blocked = await prisma.user.findUnique({ where: { id: blockedId } })
  if (!blocked) return res.status(404).json({ error: 'User not found.' })

  await prisma.block.upsert({
    where: { blockerId_blockedId: { blockerId: req.user.id, blockedId } },
    create: { blockerId: req.user.id, blockedId },
    update: {},
  })
  res.status(204).send()
}

export async function unblockUser(req: Request, res: Response) {
  const blockedId = z.string().parse(String(req.params.userId))
  const result = await prisma.block.deleteMany({
    where: { blockerId: req.user.id, blockedId },
  })

  if (result.count === 0) return res.status(404).json({ error: 'Block not found.' })
  res.status(204).send()
}

export async function listReports(req: Request, res: Response) {
  const reports = await prisma.report.findMany({
    where: { status: 'OPEN' },
    include: {
      reporter: { select: { id: true, name: true, phone: true } },
      reported: { select: { id: true, name: true, phone: true } },
    },
    orderBy: { createdAt: 'asc' },
  })
  res.json({ reports })
}

export async function resolveReport(req: Request, res: Response) {
  const status = z.enum(['REVIEWED', 'DISMISSED']).parse(req.body.status)
  const report = await prisma.report.update({
    where: { id: String(req.params.id) },
    data: { status },
  })
  res.json({ report })
}

export async function verifyWorker(req: Request, res: Response) {
  const status = z.enum(['VERIFIED', 'REJECTED']).parse(req.body.status)
  const worker = await prisma.workerProfile.update({
    where: { userId: String(req.params.userId) },
    data: { verificationStatus: status },
  })
  res.json({ worker })
}
