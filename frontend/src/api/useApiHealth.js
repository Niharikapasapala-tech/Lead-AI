import { useEffect, useState } from 'react'

const TIMEOUT_MS = 5000

// Checks GET /api/v1/health/ once on mount.
// status: 'checking' | 'online' | 'offline'
export function useApiHealth() {
  const [state, setState] = useState({ status: 'checking', endpoints: null })

  useEffect(() => {
    let cancelled = false
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)

    fetch('/api/v1/health/', { signal: controller.signal, headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((body) => {
        if (cancelled) return
        setState({
          status: body?.status === 'ok' ? 'online' : 'offline',
          endpoints: Number.isInteger(body?.endpoints) ? body.endpoints : null,
        })
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'offline', endpoints: null })
      })
      .finally(() => clearTimeout(timer))

    return () => {
      cancelled = true
      clearTimeout(timer)
      controller.abort()
    }
  }, [])

  return state
}
