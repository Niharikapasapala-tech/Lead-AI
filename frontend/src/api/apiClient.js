import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

let getAccessToken = null

export function configureApiAuth(getToken) {
  getAccessToken = getToken
}

// Attach token automatically to every request
api.interceptors.request.use(
  async (config) => {
    if (!getAccessToken) {
      throw new Error('API authentication is not configured')
    }

    const token = await getAccessToken()

    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }

    return config
  },
  (error) => Promise.reject(error),
)

export default api