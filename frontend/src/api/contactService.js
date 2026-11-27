// contactService.js
import api from './apiClient'

// ---------------- Contact methods (/api/methods/) ----------------

const methodToBackend = (data, leadId) => ({
  lead_id: leadId,
  contact_type: data.type || data.contact_type || 'email',
  contact_value: data.value || data.contact_value || '',
  is_preferred: data.is_preferred || false,
})

const methodFromBackend = (m) => ({
  id: m.id,
  lead_id: m.lead_id,
  type: m.contact_type,
  contact_type: m.contact_type,
  value: m.contact_value,
  is_preferred: m.is_preferred,
  created_at: m.created_at,
  updated_at: m.updated_at,
})

export async function getContactMethods(leadId) {
  if (!leadId) throw new Error('Lead ID is required')
  const response = await api.get('/../methods/', { params: { lead_id: leadId } })
  return response.data.map(methodFromBackend)
}

export async function addContactMethod(leadId, methodData) {
  if (!leadId) throw new Error('Lead ID is required')
  const response = await api.post('/../methods/', methodToBackend(methodData, leadId))
  return methodFromBackend(response.data)
}

export async function updateContactMethod(contactId, updates) {
  if (!contactId) throw new Error('Contact ID is required')
  const payload = {}
  if (updates.type || updates.contact_type) {
    payload.contact_type = updates.type || updates.contact_type
  }
  if (updates.value || updates.contact_value) {
    payload.contact_value = updates.value || updates.contact_value
  }
  if (updates.is_preferred !== undefined) {
    payload.is_preferred = updates.is_preferred
  }
  const response = await api.patch(`/../methods/${contactId}/`, payload)
  return methodFromBackend(response.data)
}

export async function deleteContactMethod(contactId) {
  if (!contactId) throw new Error('Contact ID is required')
  await api.delete(`/../methods/${contactId}/`)
  return true
}

export async function savePreferredContact(leadId, contactId) {
  if (!leadId || !contactId) throw new Error('Lead ID and Contact ID are required')
  const contacts = await getContactMethods(leadId)
  for (const contact of contacts) {
    if (contact.is_preferred && contact.id !== contactId) {
      await updateContactMethod(contact.id, { is_preferred: false })
    }
  }
  return updateContactMethod(contactId, { is_preferred: true })
}

// ---------------- Contact progress (/api/progress/) ----------------
// Backend status choices: pending | in_progress | completed
// Frontend dropdown values: not_contacted | in_progress | contacted | replied | no_response

const toBackendStatus = (status) => {
  if (status === 'completed') return 'completed'
  if (status === 'contacted' || status === 'replied') return 'completed'
  if (status === 'in_progress') return 'in_progress'
  return 'pending'
}

const toFrontendStatus = (status) => {
  if (status === 'completed') return 'contacted'
  if (status === 'in_progress') return 'in_progress'
  return 'not_contacted'
}

const progressFromBackend = (p) => ({
  id: p.id,
  lead_id: p.lead_id,
  contact_status: toFrontendStatus(p.status),
  status: p.status,
  completed_at: p.completed_at,
})

export async function getContactProgress(leadId) {
  if (!leadId) throw new Error('Lead ID is required')
  const response = await api.get('/../progress/', { params: { lead_id: leadId } })
  const item = Array.isArray(response.data) ? response.data[0] : response.data

  if (!item) {
    return { id: null, contact_status: 'not_contacted', status: 'pending' }
  }

  return progressFromBackend(item)
}

export async function updateContactProgress(leadId, updates) {
  if (!leadId) throw new Error('Lead ID is required')

  // NOTE: this serializer has no notes field, so approach notes cannot be saved yet.
  const payload = {
    lead_id: leadId,
    status: toBackendStatus(updates.contact_status || updates.status),
  }

  const existing = await getContactProgress(leadId)

  const response = existing.id
    ? await api.patch(`/../progress/${existing.id}/`, payload)
    : await api.post('/../progress/', payload)

  return progressFromBackend(response.data)
}

export async function completeContactStage(leadId) {
  return updateContactProgress(leadId, { contact_status: 'contacted' })
}

export async function isContactStageComplete(leadId) {
  const progress = await getContactProgress(leadId)
  return progress.contact_status === 'contacted'
}