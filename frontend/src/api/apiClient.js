import api from './axios'

let getAccessToken = null

export function configureApiAuth(getToken) {
  getAccessToken = getToken
}

// Current Clerk session token, or null when signed out / not configured yet.
// Used by the Axios interceptor and by Swagger UI ("Try it out").
export async function getApiToken(options) {
  if (!getAccessToken) return null
  return getAccessToken(options)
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

// Clerk dev session tokens live ~60s. If one expired in flight the backend
// answers 401, so retry the request once with a freshly minted token.
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config

    if (
      error.response?.status === 401 &&
      original &&
      !original._retriedWithFreshToken &&
      getAccessToken
    ) {
      original._retriedWithFreshToken = true
      const token = await getAccessToken({ skipCache: true })

      if (token) {
        original.headers.Authorization = `Bearer ${token}`
        return api(original)
      }
    }

    return Promise.reject(error)
  },
)

export default api
