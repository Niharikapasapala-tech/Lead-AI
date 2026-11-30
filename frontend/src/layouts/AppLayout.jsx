
import { startTransition } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'

import { useAuth } from '../auth/auth-context.js'
import AppFooter from '../components/AppFooter.jsx'
import Breadcrumbs from '../components/Breadcrumbs.jsx'
import UserAvatar from '../components/UserAvatar.jsx'

import { useApiHealth } from '../api/useApiHealth.js'
import { useLeadReminders } from '../hooks/useLeadReminders.js'

import './AppLayout.css'

const NAV_ITEMS = [
  { to: '/app', label: 'Dashboard', end: true },
  { to: '/app/leads', label: 'Leads' },
  { to: '/app/contact', label: 'Contact' },
  { to: '/app/callbacks', label: 'Callbacks / Loopbacks' },
  { to: '/app/closing', label: 'Closing' },
  { to: '/app/chat', label: 'AI chat' },
  { to: '/app/api', label: 'API reference' },
  { to: '/app/profile', label: 'Profile' },
]

const STATUS_LABEL = {
  checking: 'Checking API',
  online: 'API online',
  offline: 'API offline',
}

function crumbsFor(pathname) {
  if (/^\/app\/leads\/[^/]+$/.test(pathname)) {
    return ['Lead AI', 'Leads', 'Lead Details']
  }

  const match = NAV_ITEMS.find((item) => item.to === pathname)

  if (!match || match.to === '/app') {
    return ['Lead AI', 'Dashboard']
  }

  return ['Lead AI', match.label]
}

function AppLayout() {
  useLeadReminders()

  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const api = useApiHealth()

  // Preserve the selected Lead ID on Validation and Contact pages.
  const leadMatch = pathname.match(
    /^\/app\/(?:validation|contact)\/([^/]+)$/
  )

  const handleLogout = () => {
    startTransition(() => {
      logout()
      navigate('/', { replace: true })
    })
  }

  return (
    <div className="shell">
      <aside className="shell-sidebar">
        <div className="shell-brand">
          <span className="shell-brand-mark" aria-hidden="true">
            L
          </span>
          Lead AI
        </div>

        <nav className="shell-nav" aria-label="Main">
          {NAV_ITEMS.map((item) => {
            const contactLink =
              item.label === 'Contact' && leadMatch
                ? `/app/contact/${leadMatch[1]}`
                : item.to

            return (
              <NavLink
                key={item.to}
                to={contactLink}
                end={item.end}
                className={({ isActive }) =>
                  `shell-nav-link${isActive ? ' is-active' : ''}`
                }
              >
                {item.label}
              </NavLink>
            )
          })}
        </nav>

        <div
          className={`shell-api-status is-${api.status}`}
          role="status"
        >
          <span className="shell-api-dot" aria-hidden="true" />
          {STATUS_LABEL[api.status]}
        </div>
      </aside>

      <div className="shell-main">
        <header className="shell-topbar">
          <Breadcrumbs items={crumbsFor(pathname)} />

          <div className="shell-user">
            <UserAvatar name={user?.name ?? 'Account'} size={32} />
            <span className="shell-user-name">{user?.name}</span>

            <button
              type="button"
              className="btn btn-ghost shell-logout"
              onClick={handleLogout}
            >
              Log out
            </button>
          </div>
        </header>

        <main className="shell-content">
          <Outlet context={{ api }} />
        </main>

        <AppFooter />
      </div>
    </div>
  )
}

export default AppLayout
