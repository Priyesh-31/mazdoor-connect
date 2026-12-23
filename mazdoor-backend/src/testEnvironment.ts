process.env.NODE_ENV = 'test'
process.env.REDIS_URL = ''
process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/never_connect'
process.env.DIRECT_URL = process.env.DATABASE_URL
process.env.JWT_SECRET = 'test-only-secret-never-for-production'
process.env.OTP_MODE = 'dummy'
process.env.LOG_LEVEL = 'silent'

