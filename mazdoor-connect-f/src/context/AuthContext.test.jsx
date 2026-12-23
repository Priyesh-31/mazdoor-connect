import { it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, cleanup, fireEvent, act } from '@testing-library/react'
import { AuthProvider, useAuth } from './AuthContext.jsx'
import { authAPI } from '../api/client.js'
vi.mock('../api/client.js', () => ({
  authAPI: { getMe: vi.fn() },
  saveSession: vi.fn(),
  clearSession: () => { localStorage.removeItem('mc_token'); localStorage.removeItem('mc_user') },
}))
function Probe() {
  const { user, loading, sessionError, logout } = useAuth()
  return <div><p>{loading ? 'Loading' : user ? 'Signed in' : 'Signed out'}{sessionError}</p><button onClick={logout}>Log out</button></div>
}
beforeEach(() => { cleanup(); vi.clearAllMocks(); localStorage.clear(); localStorage.setItem('mc_token', 'old'); localStorage.setItem('mc_user', '{"name":"Cached"}') })
it('clears a rejected session instead of restoring the cached identity', async () => {
  authAPI.getMe.mockRejectedValue(Object.assign(new Error('Expired'), { status: 401 }))
  render(<AuthProvider><Probe /></AuthProvider>)
  await screen.findByText('Signed out')
  expect(localStorage.getItem('mc_token')).toBeNull()
})
it('keeps credentials for retry but hides protected UI during an outage', async () => {
  authAPI.getMe.mockRejectedValue(new Error('Failed to fetch'))
  render(<AuthProvider><Probe /></AuthProvider>)
  await waitFor(() => expect(screen.getByText(/Unable to verify your session/)).toBeInTheDocument())
  expect(screen.queryByText('Signed in')).not.toBeInTheDocument()
  expect(localStorage.getItem('mc_token')).toBe('old')
})

it('ignores a delayed verification response after logout', async () => {
  let resolveVerification
  authAPI.getMe.mockImplementation(() => new Promise(resolve => { resolveVerification = resolve }))
  render(<AuthProvider><Probe /></AuthProvider>)
  await waitFor(() => expect(authAPI.getMe).toHaveBeenCalled())
  fireEvent.click(screen.getByRole('button', { name: 'Log out' }))
  await act(async () => { resolveVerification({ user: { name: 'Old user' } }) })
  expect(screen.getByText('Signed out')).toBeInTheDocument()
  expect(localStorage.getItem('mc_token')).toBeNull()
})

