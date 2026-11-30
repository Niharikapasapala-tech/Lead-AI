
const STORAGE_KEY = 'lead-pilot-callbacks-v1'

function migrateLegacyCallbacks(data) {
  if (Array.isArray(data)) return data

  if (!data || typeof data !== 'object') return []

  const migrated = []

  Object.entries(data).forEach(([leadId, record]) => {
    if (!record || typeof record !== 'object') return

    const contacts = Array.isArray(record.contacts)
      ? record.contacts
      : []

    contacts.forEach((contact, index) => {
      migrated.push({
        id: crypto.randomUUID(),
        lead_id: leadId,
        step: contact.step || `${index + 1} Contact`,
        date: contact.date || new Date().toISOString().split('T')[0],
        description: contact.description || '',
        status:
          index === contacts.length - 1
            ? record.status || 'Continuing'
            : 'Continuing',
        transferredToClosing:
          index === contacts.length - 1
            ? Boolean(record.transferredToClosing)
            : false,
        transferredAt:
          index === contacts.length - 1
            ? record.transferredAt || null
            : null,
        createdAt: new Date().toISOString(),
      })
    })
  })

  return migrated
}

function getStoredCallbacks() {
  try {
    const storedData = localStorage.getItem(STORAGE_KEY)
    if (!storedData) return []

    const parsedData = JSON.parse(storedData)
    const callbacks = migrateLegacyCallbacks(parsedData)

    // Save the converted format so future reads are consistent.
    if (!Array.isArray(parsedData)) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(callbacks))
    }

    return callbacks
  } catch {
    throw new Error('Unable to read callback data.')
  }
}

function saveStoredCallbacks(callbacks) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(callbacks))
  } catch {
    throw new Error('Unable to save callback data.')
  }
}

export async function getAllCallbacks() {
  return getStoredCallbacks()
}

export async function getCallbacks(leadId) {
  if (!leadId) {
    throw new Error('Lead ID is required.')
  }

  return getStoredCallbacks().filter(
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
    lead_id: String(leadId),
    step: data.step || 'Second Contact',
    date: data.date,
    description: data.description.trim(),
    status: data.status || 'Continuing',
    transferredToClosing: false,
    transferredAt: null,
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

  callbacks[callbackIndex] = {
    ...callbacks[callbackIndex],
    ...data,
    updatedAt: new Date().toISOString(),
  }

  saveStoredCallbacks(callbacks)
  return callbacks[callbackIndex]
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

  return updateCallback(callbackId, { status })
}
