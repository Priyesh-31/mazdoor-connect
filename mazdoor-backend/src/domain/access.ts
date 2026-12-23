import type { Prisma } from '@prisma/client'
import prisma from '../config/db.js'
import { HttpError } from '../http.js'

export async function assertInteractionAllowed(a: string, b: string, db: Pick<Prisma.TransactionClient, 'user' | 'block'> = prisma): Promise<void> {
  const users = await db.user.findMany({ where: { id: { in: [a, b] } }, select: { id: true, isBlocked: true } })
  if (users.length !== new Set([a, b]).size || users.some(user => user.isBlocked)) throw new HttpError(403, 'This interaction is unavailable.')
  const block = await db.block.findFirst({ where: { OR: [{ blockerId: a, blockedId: b }, { blockerId: b, blockedId: a }] } })
  if (block) throw new HttpError(403, 'This interaction is blocked.')
}
