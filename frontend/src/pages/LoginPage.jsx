import { SignIn } from '@clerk/react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/auth-context.js'
import { safeRedirectPath } from '../auth/session.js'
import LoadingSpinner from '../components/LoadingSpinner.jsx'
import './LoginPage.css'

function LoginPage() {
  const { isAuthenticated, isLoaded, isConfigured } = useAuth()
  const location = useLocation()
  const redirectTo = safeRedirectPath(location.state?.from)

  if (!isLoaded) {
    return <LoadingSpinner message="Loading sign-in..." />
  }

  if (isAuthenticated) {
    return <Navigate to={redirectTo} replace />
  }

  if (!isConfigured) {
    return (
      <div className="login-page">
        <div className="login-page-card">
          <Link to="/" className="login-page-brand">
            <span className="login-page-mark" aria-hidden="true">L</span>
            Lead AI
          </Link>
          <h1>Sign-in unavailable</h1>
          <p className="login-page-notice" role="alert">
            Add VITE_CLERK_PUBLISHABLE_KEY to frontend/.env.local to enable Clerk sign-in.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="login-page">
      <div className="login-page-content">
        <SignIn routing="hash" forceRedirectUrl={redirectTo} />
        <Link to="/" className="login-page-back">
          ← Back to home
        </Link>
      </div>
    </div>
  )
}

export default LoginPage
