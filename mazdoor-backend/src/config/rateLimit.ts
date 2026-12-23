import { RedisStore, type RedisReply } from 'rate-limit-redis'
import { redis } from './redis.js'

export function redisRateLimitStore(namespace: string) {
  if (!redis) return undefined
  const client = redis

  return new RedisStore({
    prefix: `mc:rate:${namespace}:`,
    sendCommand: (...args: string[]) => client.call(args[0], ...args.slice(1)) as Promise<RedisReply>,
  })
}
