// Refuse to run this suite against application or remote databases.
const target = process.env.TEST_DATABASE_URL
if (!target) throw new Error('Set TEST_DATABASE_URL to a disposable local mazdoor_validation database.')
const url = new URL(target)
if (!['127.0.0.1', 'localhost', '::1', '[::1]'].includes(url.hostname) || url.pathname !== '/mazdoor_validation') {
  throw new Error('PostgreSQL integration tests require a local database named mazdoor_validation.')
}
process.env.NODE_ENV = 'test'
process.env.DATABASE_URL = target
process.env.DIRECT_URL = target
process.env.REDIS_URL = ''
process.env.JWT_SECRET = 'integration-only-never-use-in-production'
process.env.OTP_MODE = 'dummy'
process.env.DUMMY_OTP = '123456'
process.env.LOG_LEVEL = 'silent'
