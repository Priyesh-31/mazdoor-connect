import Redis from 'ioredis'

const redisUrl = process.env.REDIS_URL

export const redis = redisUrl
  ? new Redis(redisUrl, { lazyConnect: true, maxRetriesPerRequest: 1 })
  : null

export async function connectRedis(): Promise<void> {
  if (!redis) return
  await redis.connect()
}
