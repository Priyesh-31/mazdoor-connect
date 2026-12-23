import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { createHash } from 'node:crypto'
import { sendOTPHandler, registerWorker, registerCustomer, login, getMe } from '../controllers/authController.js'
import { authenticate } from '../middleware/auth.js'
import { redisRateLimitStore } from '../config/rateLimit.js'
import { asyncRoute } from '../http.js'
import { phoneSchema } from '../domain/phone.js'

const router = Router()
const otpLimit = rateLimit({ windowMs: 10 * 60 * 1000, max: 5, message: { error: 'Too many OTP requests. Try again in 10 minutes.' }, store: redisRateLimitStore('otp-ip') })
const phoneLimit = rateLimit({
  windowMs: 10 * 60 * 1000, max: 3,
  keyGenerator: req => createHash('sha256').update(String(req.body.phone)).digest('hex'),
  store: redisRateLimitStore('otp-phone'),
  message: { error: 'Too many codes requested for this phone. Try again in 10 minutes.' },
})
router.post('/send-otp', otpLimit, (req, _res, next) => {
  try { req.body.phone = phoneSchema.parse(req.body?.phone); next() } catch (error) { next(error) }
}, phoneLimit, asyncRoute(sendOTPHandler))
router.post('/register/worker', asyncRoute(registerWorker))
router.post('/register/customer', asyncRoute(registerCustomer))
router.post('/login', asyncRoute(login))
router.get('/me', asyncRoute(authenticate), asyncRoute(getMe))
export default router

