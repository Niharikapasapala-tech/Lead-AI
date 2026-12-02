import axios from 'axios'

// Every service path is relative to the versioned API root (/api/v1).
// In development Vite proxies /api to Django, so no CORS setup is needed.
// Override with VITE_API_BASE_URL (e.g. https://api.example.com/api/v1) in production.
export function getApiBaseUrl() {
  const configuredUrl = import.meta.env.VITE_API_BASE_URL?.trim()
  const baseUrl = configuredUrl || '/api/v1'
  const normalized = baseUrl.replace(/\/+$/, '')

  if (/\/api\/v1$/i.test(normalized)) return normalized
  if (/\/api$/i.test(normalized)) return `${normalized}/v1`
  return `${normalized}/api/v1`
}

const api = axios.create({
  baseURL: getApiBaseUrl(),
  headers: {
    'Content-Type': 'application/json',
  },
})

export default api
