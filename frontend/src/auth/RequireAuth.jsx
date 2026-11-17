import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './auth-context.js'

// Wraps every /app route. Signed-out visitors go to /login, and we remember
// where they were heading so login can send them back there.
function RequireAuth() {
  const { isAuthenticated } = useAuth()
  const location = useLocation()

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return <Outlet />
}

export default RequireAuth
