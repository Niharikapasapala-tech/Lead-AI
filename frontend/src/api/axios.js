import axios from 'axios'

// Every service path is relative to the versioned API root (/api/v1).
// In development Vite proxies /api to Django, so no CORS setup is needed.
// Override with VITE_API_BASE_URL (e.g. https://api.example.com/api/v1) in production.
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
})

export default api
