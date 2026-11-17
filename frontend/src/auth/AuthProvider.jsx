import { useCallback, useMemo, useState } from 'react'
import { AuthContext } from './auth-context.js'
import { DEMO_USER, clearSession, readSession, writeSession } from './session.js'

function AuthProvider({ children }) {
  const [user, setUser] = useState(() => readSession())

  // Demo login: no credentials are checked or stored.
  const login = useCallback(() => {
    writeSession(DEMO_USER)
    setUser({ ...DEMO_USER })
  }, [])

  const logout = useCallback(() => {
    clearSession()
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({ user, isAuthenticated: user !== null, login, logout }),
    [user, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export default AuthProvider
