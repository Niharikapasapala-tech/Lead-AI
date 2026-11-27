// closingService.js
import api from './apiClient'

// Convert frontend fields into Django serializer fields
const mapToBackend = (data, leadId) => {
  const payload = {}

  if (leadId) {
    payload.lead_id = leadId
  }

  if (data.status !== undefined) {
    payload.status = data.status
  }

  if (data.closingDate !== undefined || data.closing_date !== undefined) {
    payload.closing_date = data.closingDate ?? data.closing_date
  }

  if (data.billingAmount !== undefined || data.deal_amount !== undefined) {
    const amount = data.billingAmount ?? data.deal_amount
    if (amount !== '') {
      payload.deal_amount = Number(amount)
    }
  }

  if (data.description !== undefined || data.notes !== undefined) {
    payload.notes = data.description ?? data.notes
  }

  return payload
}

// Convert Django response into frontend fields
const mapFromBackend = (backendDeal) => ({
  id: backendDeal.id,
  lead_id: backendDeal.lead_id,
  name: backendDeal.lead_name,
  company_name: backendDeal.company_name,
  billingAmount: backendDeal.deal_amount ?? '',
  closingDate: backendDeal.closing_date || '',
  description: backendDeal.notes || '',
  status: backendDeal.status,
  created_at: backendDeal.created_at,
  updated_at: backendDeal.updated_at,
})

// GET all closing records
export async function getClosingDeals() {
  const response = await api.get('/closings/')
  const data = Array.isArray(response.data)
    ? response.data
    : response.data.results || []
  return data.map(mapFromBackend)
}

// GET closing record by lead ID
export async function getClosingDealByLeadId(leadId) {
  if (!leadId) {
    throw new Error('Lead ID is required.')
  }
  try {
    const response = await api.get('/closings/', {
      params: { lead_id: leadId },
    })
    const data = Array.isArray(response.data)
      ? response.data[0]
      : response.data.results?.[0] || response.data
    return data ? mapFromBackend(data) : null
  } catch (error) {
    if (error.response?.status === 404) return null
    throw error
  }
}

// POST create closing record
export async function addClosingDeal(leadId, data = {}) {
  if (!leadId) throw new Error('Lead ID is required.')
  const payload = mapToBackend(data, leadId)
  const response = await api.post('/closings/', payload)
  return mapFromBackend(response.data)
}

// PATCH update closing record
export async function updateClosingDeal(dealId, data) {
  if (!dealId) throw new Error('Deal ID is required.')
  const payload = mapToBackend(data)
  const response = await api.patch(`/closings/${dealId}/`, payload)
  return mapFromBackend(response.data)
}

// DELETE closing record
export async function deleteClosingDeal(dealId) {
  if (!dealId) throw new Error('Deal ID is required.')
  await api.delete(`/closings/${dealId}/`)
  return true
}