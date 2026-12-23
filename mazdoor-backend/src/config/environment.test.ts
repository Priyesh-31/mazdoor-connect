import { validateEnvironment } from './environment.js'

const production = {
  NODE_ENV: 'production', OTP_MODE: 'twilio',
  JWT_SECRET: 'test-fixture-not-a-production-secret-123456789',
  DATABASE_URL: 'postgresql://user:password@db.example.test:5432/app',
  DIRECT_URL: 'postgresql://user:password@db.example.test:5432/app',
  REDIS_URL: 'rediss://redis.example.test:6379',
  FRONTEND_URL: 'https://mazdoor.example.test',
  TWILIO_ACCOUNT_SID: 'AC' + 'a'.repeat(32),
  TWILIO_AUTH_TOKEN: 'b'.repeat(32),
  TWILIO_PHONE_NUMBER: '+14155550123',
}

it('accepts a complete production configuration and the default SMS mode', () => {
  expect(() => validateEnvironment(production)).not.toThrow()
  expect(() => validateEnvironment({ ...production, OTP_MODE: undefined })).not.toThrow()
})

it('keeps local dummy mode available', () => {
  expect(() => validateEnvironment({ NODE_ENV: 'development', OTP_MODE: 'dummy' })).not.toThrow()
})

it.each([
  ['OTP_MODE', 'dummy'], ['OTP_MODE', 'unsupported'],
  ['TWILIO_ACCOUNT_SID', 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'],
  ['TWILIO_AUTH_TOKEN', 'your_auth_token_here'], ['TWILIO_PHONE_NUMBER', '+1xxxxxxxxxx'],
  ['REDIS_URL', 'https://redis.example.test'], ['REDIS_URL', '   '],
  ['DATABASE_URL', 'https://db.example.test'], ['DIRECT_URL', 'invalid-url'],
  ['FRONTEND_URL', 'http://example.test'], ['FRONTEND_URL', 'https://example.test/app'],
  ['FRONTEND_URL', 'https://user:password@example.test'], ['FRONTEND_URL', 'https://example.test?query=1'],
  ['TRUST_PROXY_HOPS', '-1'], ['TRUST_PROXY_HOPS', 'true'],
])('rejects invalid production %s', (key, value) => {
  expect(() => validateEnvironment({ ...production, [key]: value })).toThrow()
})
