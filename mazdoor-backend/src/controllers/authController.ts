import type { Request, Response } from 'express'
import { z } from 'zod'
import prisma from '../config/db.js'
import { sendOTP, verifyOTP } from '../services/otpService.js'
import { createToken } from '../services/tokenService.js'
import { phoneSchema } from '../domain/phone.js'
import { HttpError } from '../http.js'

const credentials = z.object({ phone: phoneSchema, otp: z.string().regex(/^\d{6,8}$/, 'Enter a valid OTP.') })
const details = credentials.extend({ name: z.string().trim().min(2).max(100) })
const workerSchema = details.extend({
  category: z.string().trim().min(2).max(60), location: z.string().trim().min(2).max(200),
  latitude: z.number().min(-90).max(90).optional(), longitude: z.number().min(-180).max(180).optional(),
  dailyRate: z.coerce.number().int().min(100).max(10000), experience: z.coerce.number().int().min(0).max(60).default(0),
  bio: z.string().max(500).optional(), available: z.boolean().default(true),
}).refine(data => (data.latitude == null) === (data.longitude == null), 'Provide both coordinates.')

async function checkOTP(phone: string, otp: string) {
  const result = await verifyOTP(phone, otp)
  if (!result.valid) throw new HttpError(400, 'reason' in result ? result.reason : 'Invalid OTP.')
}
export async function sendOTPHandler(req: Request, res: Response) {
  const { phone } = z.object({ phone: phoneSchema }).parse(req.body)
  const result = await sendOTP(phone)
  res.json({ message: 'OTP sent.', ...('dev_otp' in result ? { dev_otp: result.dev_otp } : {}) })
}
export async function registerWorker(req: Request, res: Response) {
  const { phone, otp, name, ...profile } = workerSchema.parse(req.body)
  await checkOTP(phone, otp)
  const user = await prisma.user.create({ data: { phone, name, role: 'WORKER', verifiedAt: new Date(), workerProfile: { create: profile } }, include: { workerProfile: true } })
  res.status(201).json({ token: createToken(user), user })
}
export async function registerCustomer(req: Request, res: Response) {
  const { phone, otp, name } = details.parse(req.body)
  await checkOTP(phone, otp)
  const user = await prisma.user.create({ data: { phone, name, role: 'CUSTOMER', verifiedAt: new Date() } })
  res.status(201).json({ token: createToken(user), user })
}
export async function login(req: Request, res: Response) {
  const { phone, otp } = credentials.parse(req.body)
  await checkOTP(phone, otp)
  const user = await prisma.user.findUnique({ where: { phone }, include: { workerProfile: true } })
  if (!user) throw new HttpError(404, 'Phone not registered. Please sign up.')
  if (user.isBlocked) throw new HttpError(403, 'Your account is blocked.')
  res.json({ token: createToken(user), user })
}
export function getMe(req: Request, res: Response) { res.json({ user: req.user }) }

