// Only allow redirecting back to pages inside the app. Blocks open redirects
// such as "//evil.example" or "https://evil.example" coming from router state.
export function safeRedirectPath(path, fallback = '/app') {
  if (typeof path !== 'string') return fallback
  if (path.startsWith('//') || path.includes('\\')) return fallback
  const pathname = path.split(/[?#]/, 1)[0]
  if (pathname !== '/app' && !pathname.startsWith('/app/')) return fallback
  return path
}
