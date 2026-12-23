import 'dotenv/config'
import http from 'node:http'
import { asyncRoute, errorResponse } from './http.js'
import { validateEnvironment } from './config/environment.js'
import { frontendCors } from './config/cors.js'
import express, { type NextFunction, type Request, type Response } from 'express'
import cors from 'cors'
import helmet from 'helmet'
import pino from 'pino'
import pinoHttp from 'pino-http'
import * as Sentry from '@sentry/node'
import { Server } from 'socket.io'
import swaggerUi from 'swagger-ui-express'
import rateLimit from 'express-rate-limit'
import authRoutes from './routes/auth.js'
import workerRoutes from './routes/workers.js'
import jobRoutes from './routes/jobs.js'
import safetyRoutes from './routes/safety.js'
import notificationRoutes from './routes/notifications.js'
import openapi from './openapi.js'
import { redis, connectRedis } from './config/redis.js'
import { redisRateLimitStore } from './config/rateLimit.js'
import { registerRealtimeServer } from './realtime.js'
import prisma from './config/db.js'
import { checkReadiness } from './health.js'

const logger = pino({ level: process.env.LOG_LEVEL || 'info', redact: ['req.headers.authorization', 'req.headers.cookie'] })

if (process.env.SENTRY_DSN) {
  Sentry.init({ dsn: process.env.SENTRY_DSN, environment: process.env.NODE_ENV || 'development' })
}

export function createApp() {
  const app = express()
  if (process.env.TRUST_PROXY_HOPS) app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS))
  const generalLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    message: { error: 'Too many requests. Try again later.' },
    store: redisRateLimitStore('general'),
  })

  app.use(helmet())
  app.use(cors(frontendCors()))
  app.use(pinoHttp({ logger }))

  app.get('/health', (_req, res) => {
    let redisStatus = 'disabled'
    if (redis) {
      redisStatus = redis.status
    }
    res.json({ status: 'ok', redis: redisStatus, timestamp: new Date().toISOString() })
  })
  app.get('/ready', asyncRoute(async (_req, res) => {
    const redisClient = redis
    const result = await checkReadiness({
      database: () => prisma.$queryRaw`SELECT 1`,
      redis: redisClient ? () => redisClient.ping() : undefined,
    })
    res.set('Cache-Control', 'no-store').status(result.status === 'ready' ? 200 : 503).json(result)
  }))
  app.use(generalLimit)
  app.use(express.json({ limit: '32kb' }))
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi))
  app.use('/api/auth', authRoutes)
  app.use('/api/workers', workerRoutes)
  app.use('/api/jobs', jobRoutes)
  app.use('/api/safety', safetyRoutes)
  app.use('/api/notifications', notificationRoutes)
  app.use((_req, res) => res.status(404).json({ error: 'Route not found.' }))
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    logger.error({ err }, 'Unhandled error')
    if (process.env.SENTRY_DSN) Sentry.captureException(err)
    const mapped = errorResponse(err)
    res.status(mapped.status).json({ error: mapped.error })
  })
  return app
}

export async function startServer() {
  validateEnvironment()
  await connectRedis()
  const app = createApp()
  const server = http.createServer(app)
  const io = new Server(server, {
    cors: frontendCors(),
  })
  registerRealtimeServer(io)
  const port = Number(process.env.PORT || 5000)
  server.listen(port, () => logger.info({ port }, 'MazdoorConnect API started'))
  return { app, server, io }
}

if (process.env.NODE_ENV !== 'test') {
  startServer().catch(error => {
    logger.fatal({ err: error }, 'Failed to start API')
    process.exitCode = 1
  })
}
