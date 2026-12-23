import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest'

let api
const response = (status, body) => ({ ok: status >= 200 && status < 300, status, text: async () => body })

beforeEach(async () => {
  localStorage.clear()
  vi.resetModules()
  vi.stubEnv('VITE_USE_BACKEND', 'true')
  vi.stubEnv('VITE_API_URL', ' http://localhost:5000/api/ ')
  vi.stubGlobal('fetch', vi.fn())
  api = await import('./client.js')
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('backend requests', () => {
  it('normalizes the configured URL and preserves false and zero filters', async () => {
    fetch.mockResolvedValue(response(200, '{"workers":[],"pagination":{"nextCursor":null}}'))
    await api.workersAPI.getAll({ available: false, minRate: 0 })
    expect(fetch.mock.calls[0][0]).toBe('http://localhost:5000/api/workers?available=false&minRate=0')
  })

  it('rejects an HTML fallback instead of displaying an empty worker list', async () => {
    fetch.mockResolvedValue(response(200, '<html>Frontend fallback</html>'))
    await expect(api.workersAPI.getAll()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  })

  it('rejects a missing worker list or profile instead of inventing empty data', async () => {
    fetch.mockResolvedValue(response(200, '{}'))
    await expect(api.workersAPI.getAll()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
    await expect(api.workersAPI.getById('worker')).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  })

  it('accepts a successful no-content response', async () => {
    fetch.mockResolvedValue(response(204, ''))
    await expect(api.safetyAPI.unblock('worker')).resolves.toEqual({})
  })

  it('preserves server errors and credentials during an outage', async () => {
    localStorage.setItem('mc_token', 'session')
    fetch.mockResolvedValue(response(503, '{"error":"Database unavailable. Please try again later."}'))
    await expect(api.workersAPI.getAll()).rejects.toMatchObject({ status: 503, message: 'Database unavailable. Please try again later.' })
    expect(localStorage.getItem('mc_token')).toBe('session')
  })

  it('reports HTTP failures even when a proxy returns HTML', async () => {
    fetch.mockResolvedValue(response(502, '<html>Bad gateway</html>'))
    await expect(api.workersAPI.getAll()).rejects.toMatchObject({ status: 502, message: 'Server unavailable (502). Please try again later.' })
  })

  it('reports connection failures without switching to demo data', async () => {
    fetch.mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(api.workersAPI.getAll()).rejects.toMatchObject({ code: 'NETWORK_ERROR' })
    expect(localStorage.getItem('mc_demo_users')).toBeNull()
  })

  it('keeps the timeout active while downloading the body', async () => {
    vi.useFakeTimers()
    fetch.mockImplementation(async (_url, { signal }) => ({
      ok: true, status: 200,
      text: () => new Promise((_, reject) => {
        signal.addEventListener('abort', () => reject(Object.assign(new Error('Aborted'), { name: 'AbortError' })), { once: true })
      }),
    }))
    const result = api.workersAPI.getAll()
    const checked = expect(result).rejects.toMatchObject({ code: 'REQUEST_TIMEOUT' })
    await vi.advanceTimersByTimeAsync(15000)
    await checked
    expect(vi.getTimerCount()).toBe(0)
  })

  it('clears an expired session and notifies the UI', async () => {
    localStorage.setItem('mc_token', 'expired')
    localStorage.setItem('mc_user', '{"name":"Cached"}')
    const dispatch = vi.spyOn(window, 'dispatchEvent')
    fetch.mockResolvedValue(response(401, '{"error":"Token expired"}'))
    await expect(api.authAPI.getMe()).rejects.toMatchObject({ status: 401 })
    expect(localStorage.getItem('mc_token')).toBeNull()
    expect(localStorage.getItem('mc_user')).toBeNull()
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'mc:session-expired' }))
  })

  it('does not clear a newer session when an earlier request returns 401', async () => {
    localStorage.setItem('mc_token', 'old')
    fetch.mockImplementation(async () => {
      localStorage.setItem('mc_token', 'new')
      return response(401, '{"error":"Token expired"}')
    })
    await expect(api.authAPI.getMe()).rejects.toMatchObject({ status: 401 })
    expect(localStorage.getItem('mc_token')).toBe('new')
  })
})
