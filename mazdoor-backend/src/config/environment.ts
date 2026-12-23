export function validateEnvironment(env: NodeJS.ProcessEnv = process.env): void {
  if (env.NODE_ENV !== 'production') return
  if (env.OTP_MODE === 'dummy') throw new Error('Dummy OTP mode is forbidden in production.')
  if (env.OTP_MODE && env.OTP_MODE !== 'twilio') throw new Error('Production OTP_MODE must be twilio.')
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32 || env.JWT_SECRET.includes('change-me')) throw new Error('Production requires a strong JWT_SECRET of at least 32 characters.')
  for (const key of ['DATABASE_URL', 'DIRECT_URL', 'REDIS_URL', 'FRONTEND_URL', 'TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_PHONE_NUMBER']) {
    if (!env[key]?.trim()) throw new Error('Missing production setting: ' + key)
  }
  if (!/^AC[0-9a-f]{32}$/i.test(env.TWILIO_ACCOUNT_SID!)) throw new Error('Production requires a valid TWILIO_ACCOUNT_SID.')
  if (!/^[0-9a-f]{32}$/i.test(env.TWILIO_AUTH_TOKEN!)) throw new Error('Production requires a valid TWILIO_AUTH_TOKEN.')
  if (!/^\+[1-9]\d{7,14}$/.test(env.TWILIO_PHONE_NUMBER!)) throw new Error('Production requires a valid TWILIO_PHONE_NUMBER in international format.')
  try {
    const frontend = new URL(env.FRONTEND_URL!)
    if (frontend.protocol !== 'https:' || frontend.username || frontend.password || frontend.search || frontend.hash || frontend.pathname !== '/') throw new Error()
  } catch { throw new Error('Production FRONTEND_URL must be an HTTPS origin without a path, credentials or query.') }
  for (const [key, protocols] of [['DATABASE_URL', ['postgres:', 'postgresql:']], ['DIRECT_URL', ['postgres:', 'postgresql:']], ['REDIS_URL', ['redis:', 'rediss:']]] as const) {
    try {
      const url = new URL(env[key]!)
      if (!(protocols as readonly string[]).includes(url.protocol) || !url.hostname) throw new Error()
    } catch { throw new Error('Invalid production connection URL: ' + key) }
  }
  if (env.TRUST_PROXY_HOPS && !/^\d+$/.test(env.TRUST_PROXY_HOPS)) throw new Error('TRUST_PROXY_HOPS must be a non-negative integer.')
}

