import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react'
import { authAPI, saveSession, clearSession } from '../api/client.js'
const AuthContext = createContext(null)
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sessionError, setSessionError] = useState('')
  const verification = useRef(0)
  const verifySession = useCallback(async () => {
    const attempt = ++verification.current
    const token = localStorage.getItem('mc_token')
    setLoading(true)
    setSessionError('')
    if (!token) { setUser(null); setLoading(false); return }
    try {
      const data = await authAPI.getMe()
      if (attempt !== verification.current) return
      setUser(data.user)
      saveSession(token, data.user)
    } catch (error) {
      if (attempt !== verification.current) return
      setUser(null)
      if (error.status === 401 || error.status === 403) clearSession()
      else setSessionError('Unable to verify your session. Check your connection and retry.')
    } finally { if (attempt === verification.current) setLoading(false) }
  }, [])
  useEffect(() => { const timer = setTimeout(verifySession, 0); return () => { clearTimeout(timer); verification.current += 1 } }, [verifySession])
  const logout = useCallback(() => { verification.current += 1; clearSession(); setUser(null); setSessionError(''); setLoading(false) }, [])
  useEffect(() => {
    window.addEventListener('mc:session-expired', logout)
    return () => window.removeEventListener('mc:session-expired', logout)
  }, [logout])
  const loginUser = useCallback((token, data) => { verification.current += 1; saveSession(token, data); setUser(data); setSessionError(''); setLoading(false) }, [])
  return <AuthContext.Provider value={{ user, loading, sessionError, retrySession: verifySession, loginUser, logout }}>{children}</AuthContext.Provider>
}
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
