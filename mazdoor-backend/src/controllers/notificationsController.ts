import type { Request, Response } from 'express'
import prisma from '../config/db.js'

export async function listNotifications(req: Request, res: Response) {
  const notifications = await prisma.notification.findMany({
    where: { userId: req.user.id },
    orderBy: { createdAt: 'desc' },
  })

  res.json({ notifications })
}

export async function markNotificationRead(req: Request, res: Response) {
  const notification = await prisma.notification.findFirst({
    where: { id: String(req.params.id), userId: req.user.id },
  })

  if (!notification) return res.status(404).json({ error: 'Notification not found.' })

  const updated = await prisma.notification.update({
    where: { id: notification.id },
    data: { readAt: new Date() },
  })

  res.json({ notification: updated })
}

export async function markAllNotificationsRead(req: Request, res: Response) {
  const result = await prisma.notification.updateMany({
    where: { userId: req.user.id, readAt: null },
    data: { readAt: new Date() },
  })

  res.json({ updatedCount: result.count })
}
