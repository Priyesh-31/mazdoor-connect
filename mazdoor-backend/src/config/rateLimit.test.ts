import { redisRateLimitStore } from './rateLimit.js'
jest.mock('./redis.js', () => ({ redis: { call: jest.fn().mockResolvedValue('sha') } }))
it('uses separate Redis key namespaces for every limiter', () => {
  const stores = ['general', 'otp-ip', 'otp-phone'].map(redisRateLimitStore)
  expect(new Set(stores.map(store => store?.prefix)).size).toBe(3)
})

