import { checkReadiness } from './health.js'

it('requires both configured dependencies to respond', async () => {
  await expect(checkReadiness({ database: async () => 1, redis: async () => 'PONG' })).resolves.toEqual({ status: 'ready', database: 'up', redis: 'up' })
})

it('reports optional local Redis as disabled', async () => {
  await expect(checkReadiness({ database: async () => 1 })).resolves.toEqual({ status: 'ready', database: 'up', redis: 'disabled' })
})

it.each(['database', 'redis'] as const)('becomes unavailable when %s fails without exposing connection details', async key => {
  const checks = { database: async () => 1, redis: async () => 'PONG', [key]: async () => { throw new Error('private connection information') } }
  const result = await checkReadiness(checks)
  expect(result.status).toBe('not_ready')
  expect(result[key]).toBe('unavailable')
  expect(JSON.stringify(result)).not.toContain('private')
})

it('bounds the response time when a dependency never responds', async () => {
  jest.useFakeTimers()
  try {
    const pending = checkReadiness({ database: () => new Promise(() => {}) }, 100)
    await jest.advanceTimersByTimeAsync(100)
    await expect(pending).resolves.toEqual({ status: 'not_ready', database: 'unavailable', redis: 'disabled' })
    expect(jest.getTimerCount()).toBe(0)
  } finally { jest.useRealTimers() }
})
