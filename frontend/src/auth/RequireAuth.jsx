import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './auth-context.js'
import { safeRedirectPath } from './session.js'
import LoadingSpinner from '../components/LoadingSpinner.jsx'

// Wraps every /app route. Signed-out visitors go to /login, and we remember
// where they were heading so login can send them back there.
function RequireAuth() {
  const { isAuthenticated, isLoaded } = useAuth()
  const location = useLocation()

  if (!isLoaded) {
    return <LoadingSpinner message="Checking your sign-in..." />
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: safeRedirectPath(location.pathname) }}
      />
    )
  }

  return <Outlet />
}

export default RequireAuth
