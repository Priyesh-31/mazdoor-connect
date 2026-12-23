import bcrypt from 'bcryptjs'
import { redis } from '../config/redis.js'
import { verifyOTP, sendOTP, RESERVE_ATTEMPT, CONSUME_OTP } from './otpService.js'
jest.mock('../config/redis.js', () => ({ redis: { eval: jest.fn(), set: jest.fn() } }))
jest.mock('../config/db.js', () => ({ __esModule: true, default: {} }))
jest.mock('bcryptjs', () => ({ __esModule: true, default: { compare: jest.fn(), hash: jest.fn() } }))
const evaluate = redis!.eval as jest.Mock
beforeEach(() => { jest.resetAllMocks(); process.env.OTP_MODE = 'dummy'; process.env.NODE_ENV = 'test' })
afterEach(() => { process.env.NODE_ENV = 'test' })
it('only accepts the request that atomically consumes the current challenge', async () => {
  let consumed = false
  evaluate.mockImplementation(async (script: string) => {
    if (script === RESERVE_ATTEMPT) return JSON.stringify({ id: 'challenge', code: 'hash' })
    if (script === CONSUME_OTP) { if (consumed) return 0; consumed = true; return 1 }
  })
  ;(bcrypt.compare as jest.Mock).mockResolvedValue(true)
  const results = await Promise.all([verifyOTP('9876543210', '123456'), verifyOTP('+919876543210', '123456')])
  expect(results.filter(result => result.valid)).toHaveLength(1)
  expect(evaluate).toHaveBeenCalledWith(RESERVE_ATTEMPT, 1, 'otp:+919876543210', 5)
})
it('does not hash when the atomic attempt reservation is rejected', async () => {
  evaluate.mockResolvedValue(null)
  expect((await verifyOTP('9876543210', '123456')).valid).toBe(false)
  expect(bcrypt.compare).not.toHaveBeenCalled()
})
it('does not consume a challenge after an incorrect code', async () => {
  evaluate.mockResolvedValue(JSON.stringify({ id: 'challenge', code: 'hash' }))
  ;(bcrypt.compare as jest.Mock).mockResolvedValue(false)
  expect((await verifyOTP('9876543210', '000000')).valid).toBe(false)
  expect(evaluate).toHaveBeenCalledTimes(1)
})
it('refuses dummy OTP even if called without startup validation', async () => {
  process.env.NODE_ENV = 'production'
  await expect(sendOTP('9876543210')).rejects.toThrow('Dummy OTP')
})

