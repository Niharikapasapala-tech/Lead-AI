//callbacksservice.js
import api from './apiClient'

// Django serializer accepts ONLY: lead_id, callback_date, callback_time, notes, status
const mapToBackend = (data, leadId) => ({
  lead_id: leadId,
  callback_date: data.callback_date || data.date || '',
  callback_time: data.callback_time || '00:00:00',
  notes: data.callback_reason || data.description || data.notes || '',
  status: data.status || data.callback_status || 'pending',
})

// Django serializer returns: id, lead_id, lead_name, callback_date,
// callback_time, notes, status, created_at, updated_at
const mapFromBackend = (backendCallback) => ({
  id: backendCallback.id,
  lead_id: backendCallback.lead_id,
  name: backendCallback.lead_name,
  callback_date: backendCallback.callback_date,
  callback_time: backendCallback.callback_time,
  notes: backendCallback.notes,
  status: backendCallback.status,
  created_at: backendCallback.created_at,
  updated_at: backendCallback.updated_at,
  // aliases the pages use
  date: backendCallback.callback_date,
  step: backendCallback.notes,
  description: backendCallback.notes,
  callback_reason: backendCallback.notes,
  callback_status: backendCallback.status,
})

export async function getAllCallbacks() {
  const response = await api.get('/callbacks/')
  return response.data.map(mapFromBackend)
}

export async function getCallbacks(leadId) {
  if (!leadId) throw new Error('Lead ID is required.')
  const response = await api.get('/callbacks/', { params: { lead_id: leadId } })
  return response.data.map(mapFromBackend)
}

export async function addCallback(leadId, data) {
  if (!leadId) throw new Error('Lead ID is required.')
  const payload = mapToBackend(data, leadId)
  if (!payload.callback_date) throw new Error('Callback date is required.')
  if (!payload.notes?.trim()) throw new Error('Callback reason is required.')
  const response = await api.post('/callbacks/', payload)
  return mapFromBackend(response.data)
}

export async function updateCallback(callbackId, data) {
  if (!callbackId) throw new Error('Callback ID is required.')
  const allowedFields = ['callback_date', 'callback_time', 'notes', 'status']
  const payload = {}
  for (const key of allowedFields) {
    if (data[key] !== undefined) payload[key] = data[key]
  }
  const response = await api.patch(`/callbacks/${callbackId}/`, payload)
  return mapFromBackend(response.data)
}

export async function deleteCallback(callbackId) {
  if (!callbackId) throw new Error('Callback ID is required.')
  await api.delete(`/callbacks/${callbackId}/`)
  return true
}

export async function updateCallbackStatus(callbackId, status) {
  if (!callbackId) throw new Error('Callback ID is required.')
  const allowedStatuses = ['pending', 'completed', 'cancelled']
  if (!allowedStatuses.includes(status)) throw new Error('Invalid callback status.')
  return updateCallback(callbackId, { status })
}