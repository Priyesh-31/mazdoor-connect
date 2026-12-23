import twilio from 'twilio'
import bcrypt from 'bcryptjs'
import { randomInt, randomUUID } from 'node:crypto'
import prisma from '../config/db.js'
import { redis } from '../config/redis.js'
import { normalizePhone } from '../domain/phone.js'

function settings() {
  const length = Number(process.env.OTP_LENGTH || 6)
  const ttl = Number(process.env.OTP_EXPIRY_MINUTES || 10) * 60
  const maxAttempts = Number(process.env.OTP_MAX_ATTEMPTS || 5)
  const mode = process.env.OTP_MODE || (process.env.NODE_ENV === 'development' ? 'dummy' : 'twilio')
  if (mode !== 'dummy' && mode !== 'twilio') throw new Error('OTP_MODE must be dummy or twilio.')
  if (!Number.isInteger(length) || length < 6 || length > 8 || !Number.isInteger(ttl) || ttl < 60 || !Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 10) throw new Error('Invalid OTP configuration.')
  if (process.env.NODE_ENV === 'production' && mode === 'dummy') throw new Error('Dummy OTP mode is forbidden in production.')
  return { length, ttl, maxAttempts, mode }
}
const expired = { valid: false, reason: 'OTP expired or not found. Please request a new one.' }
const incorrect = { valid: false, reason: 'Incorrect OTP or attempt limit reached. Please request a new code if needed.' }

// Reserve an attempt before doing expensive hashing; counter and TTL belong to this challenge.
export const RESERVE_ATTEMPT = `
local raw = redis.call('GET', KEYS[1])
if not raw then return nil end
local record = cjson.decode(raw)
if record.attempts >= tonumber(ARGV[1]) then return nil end
record.attempts = record.attempts + 1
redis.call('SET', KEYS[1], cjson.encode(record), 'KEEPTTL')
return cjson.encode(record)
`
export const CONSUME_OTP = `
local raw = redis.call('GET', KEYS[1])
if not raw then return 0 end
if cjson.decode(raw).id ~= ARGV[1] then return 0 end
return redis.call('DEL', KEYS[1])
`

export async function sendOTP(input: string) {
  const phone = normalizePhone(input)
  const { length, ttl, mode } = settings()
  const code = mode === 'dummy' ? process.env.DUMMY_OTP || '123456' : String(randomInt(10 ** (length - 1), 10 ** length))
  if (!new RegExp('^\\d{' + length + '}$').test(code)) throw new Error('Dummy OTP has the wrong length.')
  const hash = await bcrypt.hash(code, 10)
  const id = randomUUID()
  if (redis) {
    await redis.set('otp:' + phone, JSON.stringify({ id, code: hash, attempts: 0 }), 'EX', ttl)
  } else {
    await prisma.$transaction(async tx => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${phone}))`
      await tx.oTP.updateMany({ where: { phone, used: false }, data: { used: true } })
      await tx.oTP.create({ data: { id, phone, code: hash, expiresAt: new Date(Date.now() + ttl * 1000) } })
    })
  }
  if (mode === 'dummy') return { success: true, dev_otp: code }
  try {
    await twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN).messages.create({
      body: 'Your MazdoorConnect OTP is: ' + code + '. Do not share it.',
      from: process.env.TWILIO_PHONE_NUMBER, to: phone,
    })
  } catch (error) {
    if (redis) await redis.eval(CONSUME_OTP, 1, 'otp:' + phone, id)
    else await prisma.oTP.updateMany({ where: { id }, data: { used: true } })
    throw error
  }
  return { success: true }
}

export async function verifyOTP(input: string, enteredCode: string) {
  const phone = normalizePhone(input)
  const { maxAttempts } = settings()
  if (redis) {
    const raw = await redis.eval(RESERVE_ATTEMPT, 1, 'otp:' + phone, maxAttempts)
    if (typeof raw !== 'string') return expired
    const record = JSON.parse(raw) as { id: string; code: string }
    if (!await bcrypt.compare(enteredCode, record.code)) return incorrect
    const consumed = await redis.eval(CONSUME_OTP, 1, 'otp:' + phone, record.id)
    return consumed === 1 ? { valid: true } : expired
  }
  // The phone lock serializes issuance, failed attempts and successful consumption across API processes.
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${phone}))`
    const record = await tx.oTP.findFirst({ where: { phone, used: false, expiresAt: { gt: new Date() } }, orderBy: { createdAt: 'desc' } })
    if (!record || record.attempts >= maxAttempts) return expired
    const valid = await bcrypt.compare(enteredCode, record.code)
    const consumed = await tx.oTP.updateMany({
      where: { id: record.id, used: false, expiresAt: { gt: new Date() } },
      data: { attempts: { increment: 1 }, used: valid || record.attempts + 1 >= maxAttempts },
    })
    return consumed.count === 1 && valid ? { valid: true } : incorrect
  }, { timeout: 10000 })
}

