
const STORAGE_KEY = 'lead-pilot-callbacks-v1'

// Read callback records from browser localStorage
function getStoredCallbacks() {
  try {
    const storedData = localStorage.getItem(STORAGE_KEY)
    return storedData ? JSON.parse(storedData) : []
  } catch {
    throw new Error('Unable to read callback data.')
  }
}

// Save callback records to browser localStorage
function saveStoredCallbacks(callbacks) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(callbacks))
  } catch {
    throw new Error('Unable to save callback data.')
  }
}

export async function getCallbacks(leadId) {
  if (!leadId) {
    throw new Error('Lead ID is required.')
  }

  const callbacks = getStoredCallbacks()

  return callbacks.filter(
    (callback) => String(callback.lead_id) === String(leadId)
  )
}

export async function addCallback(leadId, data) {
  if (!leadId) {
    throw new Error('Lead ID is required.')
  }

  if (!data?.description?.trim()) {
    throw new Error('Conversation description is required.')
  }

  if (!data?.date) {
    throw new Error('Contact date is required.')
  }

  const callbacks = getStoredCallbacks()

  const newCallback = {
    id: crypto.randomUUID(),
    lead_id: leadId,
    step: data.step || 'Second Contact',
    date: data.date,
    description: data.description.trim(),
    status: data.status || 'Continuing',
    createdAt: new Date().toISOString(),
  }

  callbacks.push(newCallback)

  saveStoredCallbacks(callbacks)

  return newCallback
}

export async function updateCallback(callbackId, data) {
  if (!callbackId) {
    throw new Error('Callback ID is required.')
  }

  const callbacks = getStoredCallbacks()

  const callbackIndex = callbacks.findIndex(
    (callback) => callback.id === callbackId
  )

  if (callbackIndex === -1) {
    throw new Error('Callback not found.')
  }

  const updatedCallback = {
    ...callbacks[callbackIndex],
    ...data,
    updatedAt: new Date().toISOString(),
  }

  callbacks[callbackIndex] = updatedCallback

  saveStoredCallbacks(callbacks)

  return updatedCallback
}

export async function deleteCallback(callbackId) {
  if (!callbackId) {
    throw new Error('Callback ID is required.')
  }

  const callbacks = getStoredCallbacks()

  const updatedCallbacks = callbacks.filter(
    (callback) => callback.id !== callbackId
  )

  if (updatedCallbacks.length === callbacks.length) {
    throw new Error('Callback not found.')
  }

  saveStoredCallbacks(updatedCallbacks)

  return true
}

export async function updateCallbackStatus(callbackId, status) {
  if (!callbackId) {
    throw new Error('Callback ID is required.')
  }

  const allowedStatuses = [
    'Continuing',
    'Rejected',
    'Deal Completed',
  ]

  if (!allowedStatuses.includes(status)) {
    throw new Error('Invalid callback status.')
  }

  const callbacks = getStoredCallbacks()

  const callbackIndex = callbacks.findIndex(
    (callback) => callback.id === callbackId
  )

  if (callbackIndex === -1) {
    throw new Error('Callback not found.')
  }

  callbacks[callbackIndex] = {
    ...callbacks[callbackIndex],
    status,
    updatedAt: new Date().toISOString(),
  }

  saveStoredCallbacks(callbacks)

  return callbacks[callbackIndex]
}
