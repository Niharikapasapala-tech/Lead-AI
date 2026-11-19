import {
  ClerkProvider,
  useAuth as useClerkAuth,
  useUser,
} from '@clerk/react'

import { useCallback, useLayoutEffect, useMemo } from 'react'

import { AuthContext } from './auth-context.js'
import { configureApiAuth } from '../api/apiClient.js'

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
  const {
    user: clerkUser,
    isLoaded: userLoaded,
    isSignedIn,
  } = useUser()

  const {
    getToken: clerkGetToken,
    signOut,
    isLoaded: authLoaded,
  } = useClerkAuth()

  // Register Clerk's token getter for the Axios request interceptor.
  useLayoutEffect(() => {
    configureApiAuth(clerkGetToken)
  }, [clerkGetToken])

  // Convert Clerk user into the application's user structure.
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

  // Logout.
  const logout = useCallback(() => signOut(), [signOut])

  // Expose Clerk's token getter through AuthContext.
  const getToken = useCallback(
    (options) => clerkGetToken(options),
    [clerkGetToken],
  )

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(isSignedIn),
      isLoaded: userLoaded && authLoaded,
      isConfigured: true,
      logout,
      getToken,
    }),
    [
      user,
      isSignedIn,
      userLoaded,
      authLoaded,
      logout,
      getToken,
    ],
  )

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

function AuthProvider({ children }) {
  if (!publishableKey) {
    return (
      <AuthContext.Provider value={missingConfiguration}>
        {children}
      </AuthContext.Provider>
    )
  }

  return (
    <ClerkProvider
      publishableKey={publishableKey}
      signInUrl="/login"
    >
      <ClerkAuthProvider>
        {children}
      </ClerkAuthProvider>
    </ClerkProvider>
  )
}

export default AuthProvider