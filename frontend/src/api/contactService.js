//contactservice.js
import api from './apiClient'

const mapToBackend = (data, leadId) => ({
  lead_id: leadId,
  contact_type: data.contact_type || data.type || 'call',
  contact_date: data.contact_date || data.date || '',
  contact_time: data.contact_time || '00:00:00',
  duration_minutes: data.duration_minutes || data.duration || 0,
  notes: data.notes || data.description || '',
  outcome: data.outcome || 'pending',
  next_action: data.next_action || '',
  next_action_date: data.next_action_date || '',
  is_preferred: data.is_preferred || false,
})

const mapFromBackend = (backendContact) => ({
  id: backendContact.id,
  lead_id: backendContact.lead_id,
  contact_type: backendContact.contact_type,
  contact_date: backendContact.contact_date,
  contact_time: backendContact.contact_time,
  duration_minutes: backendContact.duration_minutes,
  notes: backendContact.notes,
  outcome: backendContact.outcome,
  next_action: backendContact.next_action,
  next_action_date: backendContact.next_action_date,
  is_preferred: backendContact.is_preferred,
  created_at: backendContact.created_at,
  updated_at: backendContact.updated_at,
  type: backendContact.contact_type,
  date: backendContact.contact_date,
  description: backendContact.notes,
  status: backendContact.outcome,
})

export async function getContactMethods(leadId) {
  if (!leadId) throw new Error('Lead ID is required')
  const response = await api.get('/contacts/', { params: { lead_id: leadId } })
  return response.data.map(mapFromBackend)
}

export async function addContactMethod(leadId, methodData) {
  if (!leadId) throw new Error('Lead ID is required')
  const payload = mapToBackend(methodData, leadId)
  const response = await api.post('/contacts/', payload)
  return mapFromBackend(response.data)
}

export async function updateContactMethod(contactId, updates) {
  if (!contactId) throw new Error('Contact ID is required')
  const allowedFields = ['contact_type', 'contact_date', 'contact_time', 'duration_minutes', 'notes', 'outcome', 'next_action', 'next_action_date', 'is_preferred']
  const payload = {}
  for (const key of allowedFields) {
    if (updates[key] !== undefined) payload[key] = updates[key]
  }
  const response = await api.patch(`/contacts/${contactId}/`, payload)
  return mapFromBackend(response.data)
}

export async function deleteContactMethod(contactId) {
  if (!contactId) throw new Error('Contact ID is required')
  await api.delete(`/contacts/${contactId}/`)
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

export async function getContactProgress(leadId) {
  if (!leadId) throw new Error('Lead ID is required')
  const contacts = await getContactMethods(leadId)
  const completed = contacts.filter(c => c.outcome === 'completed').length
  return {
    contact_status: completed > 0 ? 'contacted' : 'not_contacted',
    total_contacts: contacts.length,
    completed_contacts: completed,
    approach_notes: '',
  }
}

export async function updateContactProgress(leadId, updates) {
  return getContactProgress(leadId)
}

export async function completeContactStage(leadId) {
  return { leadId: String(leadId), completed: true, completedAt: new Date().toISOString() }
}

export async function isContactStageComplete(leadId) {
  const progress = await getContactProgress(leadId)
  return progress.completed_contacts > 0
}