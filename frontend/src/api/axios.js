import axios from 'axios'

function getApiBaseUrl() {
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
