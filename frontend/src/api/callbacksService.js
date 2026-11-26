//callbacksservice.js
import api from './apiClient'

const mapToBackend = (data, leadId) => ({
  lead_id: leadId,
  name: data.name || '',
  company_name: data.company_name || '',
  email: data.email || '',
  phone_number: data.phone_number || '',
  callback_date: data.callback_date || data.date || '',
  callback_time: data.callback_time || '00:00:00',
  callback_reason: data.callback_reason || data.description || '',
  callback_status: data.callback_status || data.status || 'Scheduled',
  description: data.description || '',
  assigned_to: data.assigned_to || '',
})

const mapFromBackend = (backendCallback) => ({
  id: backendCallback.callback_id,
  lead_id: backendCallback.lead_id,
  name: backendCallback.name,
  company_name: backendCallback.company_name,
  email: backendCallback.email,
  phone_number: backendCallback.phone_number,
  callback_date: backendCallback.callback_date,
  callback_time: backendCallback.callback_time,
  callback_reason: backendCallback.callback_reason,
  callback_status: backendCallback.callback_status,
  description: backendCallback.description,
  assigned_to: backendCallback.assigned_to,
  created_at: backendCallback.created_at,
  updated_at: backendCallback.updated_at,
  step: backendCallback.callback_reason,
  date: backendCallback.callback_date,
  status: backendCallback.callback_status,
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
  if (!payload.callback_reason?.trim()) throw new Error('Callback reason is required.')
  const response = await api.post('/callbacks/', payload)
  return mapFromBackend(response.data)
}

export async function updateCallback(callbackId, data) {
  if (!callbackId) throw new Error('Callback ID is required.')
  const allowedFields = ['name', 'company_name', 'email', 'phone_number', 'callback_date', 'callback_time', 'callback_reason', 'callback_status', 'description', 'assigned_to']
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
  const allowedStatuses = ['Scheduled', 'Completed', 'Cancelled']
  if (!allowedStatuses.includes(status)) throw new Error('Invalid callback status.')
  return updateCallback(callbackId, { callback_status: status })
}