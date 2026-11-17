import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/auth-context.js'
import { safeRedirectPath } from '../auth/session.js'
import './LoginPage.css'

// Demo login: one click signs in as "Demo User". No password is asked for,
// sent or stored. Swap this for the real form once the auth API exists.
function LoginPage() {
  const { isAuthenticated, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTo = safeRedirectPath(location.state?.from)

  if (isAuthenticated) {
    return <Navigate to={redirectTo} replace />
  }

  const handleLogin = () => {
    login()
    navigate(redirectTo, { replace: true })
  }

  return (
    <div className="login-page">
      <div className="login-page-card">
        <Link to="/" className="login-page-brand">
          <span className="login-page-mark" aria-hidden="true">L</span>
          Lead AI
        </Link>

        <h1>Welcome back</h1>
        <p className="login-page-sub">Log in to see your leads and the team&apos;s work.</p>

        <div className="login-page-notice" role="note">
          <strong>Demo mode</strong>
          <span>Real sign-in isn&apos;t connected yet. Click below to continue as a demo user.</span>
        </div>

        <button type="button" className="btn btn-primary btn-lg login-page-button" onClick={handleLogin}>
          Log in
        </button>

        <Link to="/" className="login-page-back">
          ← Back to home
        </Link>
      </div>
    </div>
  )
}

export default LoginPage
