import request from 'supertest'
import { createApp } from './index.js'
import { sendOTP } from './services/otpService.js'
jest.mock('./services/otpService.js', () => ({ sendOTP: jest.fn().mockResolvedValue({ success: true }), verifyOTP: jest.fn() }))
it('shares the resend budget across equivalent phone formats', async () => {
  const app = createApp()
  for (const phone of ['9876543210', '+919876543210', '919876543210']) {
    expect((await request(app).post('/api/auth/send-otp').send({ phone })).status).toBe(200)
  }
  expect((await request(app).post('/api/auth/send-otp').send({ phone: '+91 98765 43210' })).status).toBe(429)
  expect(sendOTP).toHaveBeenCalledTimes(3)
})
it('ordinary requests do not exhaust the OTP IP limiter', async () => {
  const app = createApp()
  for (let i = 0; i < 8; i++) await request(app).get('/health')
  const response = await request(app).post('/api/auth/send-otp').send({ phone: '9876543211' })
  expect(response.status).toBe(200)
})

