type Probe = () => Promise<unknown>

async function probe(run: Probe, timeoutMs: number): Promise<'up' | 'unavailable'> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([
      Promise.resolve().then(run),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Readiness timeout')), timeoutMs) }),
    ])
    return 'up'
  } catch {
    return 'unavailable'
  } finally {
    clearTimeout(timer)
  }
}

export async function checkReadiness(checks: { database: Probe; redis?: Probe }, timeoutMs = 5000) {
  const [database, redis] = await Promise.all([
    probe(checks.database, timeoutMs),
    checks.redis ? probe(checks.redis, timeoutMs) : Promise.resolve('disabled' as const),
  ])
  return {
    status: database === 'up' && redis !== 'unavailable' ? 'ready' : 'not_ready',
    database,
    redis,
  }
}
