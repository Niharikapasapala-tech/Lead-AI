import api from './apiClient.js'

export async function getMyProfile() {
  const { data } = await api.get('/me/')
  return data
}

export async function updateMyProfile(payload) {
  const { data } = await api.patch('/me/', payload)
  return data
}