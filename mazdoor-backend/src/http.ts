import type { Request, Response, NextFunction, RequestHandler } from 'express'
import { Prisma, type User, type WorkerProfile } from '@prisma/client'
import { ZodError } from 'zod'

declare global {
  namespace Express {
    interface Request { user: User & { workerProfile: WorkerProfile | null } }
  }
}

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

export function asyncRoute(handler: (req: Request, res: Response, next: NextFunction) => unknown): RequestHandler {
  return (req, res, next) => { Promise.resolve().then(() => handler(req, res, next)).catch(next) }
}

export function errorResponse(error: unknown): { status: number; error: string } {
  if (error instanceof HttpError) return { status: error.status, error: error.message }
  if (error instanceof ZodError) return { status: 400, error: error.issues[0]?.message || 'Invalid input.' }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') return { status: 409, error: 'This record already exists.' }
    if (error.code === 'P2025') return { status: 404, error: 'Record not found.' }
    if (error.code === 'P2003') return { status: 400, error: 'Referenced record does not exist.' }
    if (error.code === 'P2034') return { status: 409, error: 'Concurrent update. Please retry.' }
  }
  if (error instanceof Prisma.PrismaClientInitializationError) return { status: 503, error: 'Database unavailable. Please try again later.' }
  if (error instanceof SyntaxError && 'body' in error) return { status: 400, error: 'Invalid JSON body.' }
  return { status: 500, error: 'Something went wrong.' }
}
