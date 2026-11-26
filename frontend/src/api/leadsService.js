//leadservice.js
import api from './apiClient'

const mapToBackend = (data) => ({
  name: data.name || '',
  email: data.email || '',
  phone: data.phone || '',
  company: data.company || '',
  source: data.source || 'Website',
  status: data.status || 'New',
  score: data.score || 0,
  tags: data.tags || [],
  notes: data.notes || '',
  follow_up_at: data.followUpAt || data.follow_up_at || '',
  follow_up_done: data.followUpDone || data.follow_up_done || false,
})

const mapFromBackend = (backendLead) => ({
  id: backendLead.id || backendLead.lead_id,
  name: backendLead.name,
  email: backendLead.email,
  phone: backendLead.phone,
  company: backendLead.company,
  source: backendLead.source,
  status: backendLead.status,
  score: backendLead.score || 0,
  tags: backendLead.tags || [],
  notes: backendLead.notes,
  followUpAt: backendLead.follow_up_at,
  followUpDone: backendLead.follow_up_done,
  createdAt: backendLead.created_at,
  updatedAt: backendLead.updated_at,
})

// GET list leads with filters
export async function listLeads({
  search = '',
  status = 'All',
  sort = 'Newest',
  page = 1,
  pageSize = 10,
} = {}) {
  const params = new URLSearchParams()
  if (search) params.append('search', search)
  if (status !== 'All') params.append('status', status)
  if (sort) params.append('sort', sort)
  params.append('page', page)
  params.append('page_size', pageSize)

  const response = await api.get(`/leads/?${params.toString()}`)
  // Backend should return { items: [], total: number }
  return {
    items: (response.data.items || response.data).map(mapFromBackend),
    total: response.data.total || (response.data.items ? response.data.items.length : response.data.length),
  }
}

// GET single lead
export async function getLead(id) {
  if (!id) throw new Error('Lead ID is required.')
  const response = await api.get(`/leads/${id}/`)
  return mapFromBackend(response.data)
}

// POST create lead
export async function createLead(data) {
  const payload = mapToBackend(data)
  
  // Validate required fields
  if (!payload.name?.trim()) throw new Error('Name is required')
  if (!payload.email?.trim()) throw new Error('Email is required')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) throw new Error('Invalid email')
  if (!payload.phone?.trim()) throw new Error('Phone is required')
  if (!/^\d{10}$/.test(payload.phone)) throw new Error('Phone must be 10 digits')
  
  const response = await api.post('/leads/', payload)
  return mapFromBackend(response.data)
}

// PATCH update lead
export async function updateLead(id, data) {
  if (!id) throw new Error('Lead ID is required.')
  
  const allowedFields = [
    'name', 'email', 'phone', 'company', 'source',
    'status', 'score', 'tags', 'notes',
    'follow_up_at', 'follow_up_done'
  ]
  
  const payload = {}
  for (const key of allowedFields) {
    if (data[key] !== undefined) payload[key] = data[key]
  }
  
  const response = await api.patch(`/leads/${id}/`, payload)
  return mapFromBackend(response.data)
}

// DELETE lead
export async function deleteLead(id) {
  if (!id) throw new Error('Lead ID is required.')
  await api.delete(`/leads/${id}/`)
  return true
}