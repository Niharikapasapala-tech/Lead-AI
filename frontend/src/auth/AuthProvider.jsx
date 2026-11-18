import { ClerkProvider, useAuth as useClerkAuth, useUser } from '@clerk/react'
import { useCallback, useMemo } from 'react'
import { AuthContext } from './auth-context.js'

const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

const missingConfiguration = {
  user: null,
  isAuthenticated: false,
  isLoaded: true,
  isConfigured: false,
  logout: () => {},
  getToken: async () => null,
}

function ClerkAuthProvider({ children }) {
  const { user: clerkUser, isLoaded: userLoaded, isSignedIn } = useUser()
  const { getToken: clerkGetToken, signOut, isLoaded: authLoaded } = useClerkAuth()

  const user = useMemo(() => {
    if (!clerkUser) return null

    return {
      id: clerkUser.id,
      name:
        clerkUser.fullName ??
        clerkUser.firstName ??
        clerkUser.primaryEmailAddress?.emailAddress ??
        'Account',
      email: clerkUser.primaryEmailAddress?.emailAddress,
      imageUrl: clerkUser.imageUrl,
    }
  }, [clerkUser])
  const logout = useCallback(() => signOut(), [signOut])
  const getToken = useCallback((options) => clerkGetToken(options), [clerkGetToken])

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(isSignedIn),
      isLoaded: userLoaded && authLoaded,
      isConfigured: true,
      logout,
      getToken,
    }),
    [user, isSignedIn, userLoaded, authLoaded, logout, getToken],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

function AuthProvider({ children }) {
  if (!publishableKey) {
    return <AuthContext.Provider value={missingConfiguration}>{children}</AuthContext.Provider>
  }

  return (
    <ClerkProvider publishableKey={publishableKey} signInUrl="/login">
      <ClerkAuthProvider>{children}</ClerkAuthProvider>
    </ClerkProvider>
  )
}

export default AuthProvider
