import api from './apiClient.js'

const LEGACY_STORAGE_KEYS = [
  ['lead-pilot', 'callbacks-v1'].join('-'),
  ['lead-pilot', 'contact-v1'].join('-'),
]

if (typeof window !== 'undefined') {
  LEGACY_STORAGE_KEYS.forEach((key) => window.localStorage.removeItem(key))
}

const CALLBACK_FIELD_MAP = {
  date: 'callback_date',
  time: 'callback_time',
  reason: 'callback_reason',
  status: 'callback_status',
}

const CALLBACK_STATUSES = [
  'Scheduled',
  'Continuing',
  'Completed',
  'Not Interested',
]

function toApi(callback = {}) {
  return Object.entries(callback).reduce((payload, [key, value]) => {
    payload[CALLBACK_FIELD_MAP[key] || key] = value
    return payload
  }, {})
}

function fromApi(callback) {
  return {
    ...callback,
    id: callback.callback_id,
    date: callback.callback_date,
    time: callback.callback_time,
    reason: callback.callback_reason,
    status: callback.callback_status,
  }
}

export async function getAllCallbacks(params = {}) {
  const response = await api.get('/callbacks/', { params })
  if (!Array.isArray(response.data)) {
    throw new Error('The callbacks response was not a list.')
  }

  return response.data.map(fromApi)
}

export async function getCallbacks(leadId) {
  if (!leadId) {
    throw new Error('Lead ID is required.')
  }

  const callbacks = await getAllCallbacks()
  return callbacks.filter(
    (callback) => (
      String(callback.lead_id) === String(leadId) ||
      String(callback.lead_code) === String(leadId)
    )
  )
}

export async function addCallback(leadId, data) {
  if (!leadId) {
    throw new Error('Lead ID is required.')
  }

  const response = await api.post('/callbacks/', {
    lead_id: leadId,
    ...toApi(data),
  })

  return fromApi(response.data)
}

export async function updateCallback(callbackId, data) {
  if (!callbackId) {
    throw new Error('Callback ID is required.')
  }

  const response = await api.patch(
    `/callbacks/${callbackId}/`,
    toApi(data)
  )

  return fromApi(response.data)
}

export async function deleteCallback(callbackId) {
  if (!callbackId) {
    throw new Error('Callback ID is required.')
  }

  await api.delete(`/callbacks/${callbackId}/`)
  return true
}

export async function updateCallbackStatus(callbackId, status) {
  if (!CALLBACK_STATUSES.includes(status)) {
    throw new Error('Invalid callback status.')
  }

  return updateCallback(callbackId, { status })
}
