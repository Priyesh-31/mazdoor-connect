import type { Request, Response, NextFunction } from 'express'
import { verifyToken } from '../services/tokenService.js'
import prisma from '../config/db.js'
import { HttpError } from '../http.js'

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  const token = req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1]
  if (!token) throw new HttpError(401, 'Please log in.')
  let userId: string
  try { userId = verifyToken(token).userId } catch { throw new HttpError(401, 'Session expired or invalid. Please log in again.') }
  const user = await prisma.user.findUnique({ where: { id: userId }, include: { workerProfile: true } })
  if (!user) throw new HttpError(401, 'User no longer exists.')
  if (user.isBlocked) throw new HttpError(403, 'Your account is blocked.')
  req.user = user
  next()
}
export function workerOnly(req: Request, _res: Response, next: NextFunction) {
  if (req.user.role !== 'WORKER') throw new HttpError(403, 'Only workers can access this.')
  next()
}
export function customerOnly(req: Request, _res: Response, next: NextFunction) {
  if (req.user.role !== 'CUSTOMER') throw new HttpError(403, 'Only customers can access this.')
  next()
}
export function adminOnly(req: Request, _res: Response, next: NextFunction) {
  if (req.user.role !== 'ADMIN') throw new HttpError(403, 'Only administrators can access this.')
  next()
}

