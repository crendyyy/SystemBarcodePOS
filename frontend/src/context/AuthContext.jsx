import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, getToken, onEmailUnverified, onUnauthorized, setToken } from '../lib/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [store, setStore] = useState(null)
  const [loading, setLoading] = useState(Boolean(getToken()))

  const applySession = useCallback((session) => {
    if (session.token) setToken(session.token)
    setUser(session.user)
    setStore(session.store)
  }, [])

  const clearSession = useCallback(() => {
    setToken(null)
    setUser(null)
    setStore(null)
    try {
      localStorage.removeItem('pos_cart')
    } catch {
      // abaikan
    }
  }, [])

  useEffect(() => {
    onUnauthorized(clearSession)
    // Server menolak karena email belum diverifikasi: muat ulang data user agar
    // guard route mengarahkan ke halaman verifikasi.
    onEmailUnverified(() => {
      api('/auth/me').then(applySession).catch(() => {})
    })
    if (!getToken()) return
    api('/auth/me')
      .then(applySession)
      .catch(clearSession)
      .finally(() => setLoading(false))
  }, [applySession, clearSession])

  const login = useCallback(
    async (username, password) => {
      applySession(await api('/auth/login', { method: 'POST', body: { username, password } }))
    },
    [applySession],
  )

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' })
    } finally {
      clearSession()
    }
  }, [clearSession])

  const value = useMemo(
    () => ({
      user,
      store,
      loading,
      isOwner: user?.role === 'owner',
      login,
      logout,
      applySession,
      setUser,
      setStore,
    }),
    [user, store, loading, login, logout, applySession],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
