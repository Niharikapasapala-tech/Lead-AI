// Demo session storage.
//
// IMPORTANT: this is a placeholder for real authentication. It stores no
// credentials or tokens, only a flag saying "the demo user clicked Log in".
// When the Django JWT endpoints exist, replace the bodies of these functions
// (and AuthProvider's login/logout). The rest of the app only talks to
// useAuth(), so nothing else should need to change.

const STORAGE_KEY = 'leadai.demoSession'

export const DEMO_USER = Object.freeze({
  name: 'Demo User',
  role: 'demo',
})

// sessionStorage: the demo session is dropped when the tab is closed.
// Every access is wrapped because storage can throw (private mode, blocked
// site data) and the app must keep working without it.
export function readSession() {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    // Only trust the exact shape we write; ignore anything else.
    if (parsed && parsed.role === DEMO_USER.role && typeof parsed.name === 'string') {
      return { name: parsed.name, role: parsed.role }
    }
  } catch {
    // fall through
  }
  return null
}

export function writeSession(user) {
  try {
    window.sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ name: user.name, role: user.role }),
    )
  } catch {
    // Session just won't survive a reload; login still works in memory.
  }
}

export function clearSession() {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // ignore
  }
}

// Only allow redirecting back to pages inside the app. Blocks open redirects
// such as "//evil.example" or "https://evil.example" coming from router state.
export function safeRedirectPath(path, fallback = '/app') {
  if (typeof path !== 'string') return fallback
  if (path !== '/app' && !path.startsWith('/app/')) return fallback
  if (path.startsWith('//') || path.includes('\\')) return fallback
  return path
}
