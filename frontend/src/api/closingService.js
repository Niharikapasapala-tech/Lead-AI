import api from './apiClient'

const mapToBackend = (data, leadId) => ({
  lead_id: leadId,
  name: data.name || '',
  email: data.email || '',
  phone: data.phone || '',
  product: data.product || '',
  order_size: data.orderSize || data.order_size || '',
  description: data.description || '',
  billing_amount: data.billingAmount || data.billing_amount || '',
  billing_status: data.billingStatus || data.billing_status || 'Pending',
  closing_date: data.closingDate || data.closing_date || new Date().toISOString().split('T')[0],
  next_follow_up: data.nextFollowUp || data.next_follow_up || '',
  status: data.status || 'Deal Completed',
})

const mapFromBackend = (backendDeal) => ({
  id: backendDeal.id || backendDeal.closing_id,
  lead_id: backendDeal.lead_id,
  name: backendDeal.name,
  email: backendDeal.email,
  phone: backendDeal.phone,
  product: backendDeal.product,
  orderSize: backendDeal.order_size,
  description: backendDeal.description,
  billingAmount: backendDeal.billing_amount,
  billingStatus: backendDeal.billing_status,
  closingDate: backendDeal.closing_date,
  nextFollowUp: backendDeal.next_follow_up,
  status: backendDeal.status,
  created_at: backendDeal.created_at,
  updated_at: backendDeal.updated_at,
})

// GET all closings
export async function getClosingDeals() {
  const response = await api.get('/closings/')
  return response.data.map(mapFromBackend)
}

// GET closing by lead ID
export async function getClosingDealByLeadId(leadId) {
  if (!leadId) throw new Error('Lead ID is required.')
  try {
    const response = await api.get('/closings/', { params: { lead_id: leadId } })
    const data = Array.isArray(response.data) ? response.data[0] : response.data
    return data ? mapFromBackend(data) : null
  } catch (error) {
    if (error.response?.status === 404) return null
    throw error
  }
}

// POST create closing (uses UUID from backend)
export async function addClosingDeal(leadId, data) {
  if (!leadId) throw new Error('Lead ID is required.')
  if (!data?.product?.trim()) throw new Error('Product name is required.')
  
  const payload = mapToBackend(data, leadId)
  const response = await api.post('/closings/', payload)
  return mapFromBackend(response.data)
}

// PATCH update closing (uses UUID)
export async function updateClosingDeal(dealId, data) {
  if (!dealId) throw new Error('Deal ID is required.')
  
  const allowedFields = [
    'name', 'email', 'phone', 'product', 'order_size',
    'description', 'billing_amount', 'billing_status',
    'closing_date', 'next_follow_up', 'status'
  ]
  
  const payload = {}
  for (const key of allowedFields) {
    if (data[key] !== undefined) payload[key] = data[key]
  }
  
  const response = await api.patch(`/closings/${dealId}/`, payload)
  return mapFromBackend(response.data)
}

// DELETE closing (uses UUID)
export async function deleteClosingDeal(dealId) {
  if (!dealId) throw new Error('Deal ID is required.')
  await api.delete(`/closings/${dealId}/`)
  return true
}