import api from './apiClient.js'

// Closing API (contract D) - GET/POST /closings/, GET/PUT/PATCH/DELETE /closings/{closing_id}/
// Uses the authenticated client, so the Clerk Bearer token is sent on every call.
// Backend field names are snake_case; the UI uses camelCase, so map both ways here.

// Backend closing -> UI deal
function fromApi(closing) {
  return {
    id: closing.closing_id,
    closing_id: closing.closing_id,
    lead_id: closing.lead_id,
    name: closing.name || '',
    email: closing.email || '',
    phone: closing.phone_number || '',
    company: closing.company_name || '',
    product: closing.product || '',
    orderSize: closing.order_size || '',
    description: closing.description || '',
    billingAmount: closing.billing_amount ?? '',
    billingStatus: closing.billing_status || 'Pending',
    closingDate: closing.closing_date || '',
    nextFollowUp: closing.next_followup_date || '',
    dealStatus: closing.deal_status || 'In Progress',
    status: 'Deal Completed',
    createdAt: closing.created_at,
    updatedAt: closing.updated_at,
  }
}

// UI deal fields -> backend payload. Only fields that were provided are sent.
function toApi(data = {}) {
  const map = {
    product: 'product',
    orderSize: 'order_size',
    description: 'description',
    billingAmount: 'billing_amount',
    billingStatus: 'billing_status',
    closingDate: 'closing_date',
    nextFollowUp: 'next_followup_date',
    dealStatus: 'deal_status',
  }
  const payload = {}

  for (const [uiKey, apiKey] of Object.entries(map)) {
    if (data[uiKey] === undefined) continue
    let value = data[uiKey]

    if (typeof value === 'string') value = value.trim()
    // Empty optional numbers/dates must be null, not "" (DRF rejects "").
    if (value === '' && ['billing_amount', 'closing_date', 'next_followup_date'].includes(apiKey)) {
      value = null
    }
    payload[apiKey] = value
  }

  return payload
}

// Turn an Axios/DRF error into one readable Error with status + field errors.
function toError(error, fallback) {
  const status = error.response?.status
  const body = error.response?.data
  let message = fallback

  if (status === 401) {
    message = 'Your session has expired or is invalid. Please sign in again.'
  } else if (status === 409) {
    message = body?.detail || 'A closing already exists for this lead.'
  } else if (status === 404) {
    message = body?.detail || 'Closing not found.'
  } else if (body?.lead_id) {
    message =
      'This lead was not found in your account. Closing works only for leads that exist in the real Leads database.'
  } else if (body && typeof body === 'object') {
    if (typeof body.detail === 'string') {
      message = body.detail
    } else {
      const [field, messages] = Object.entries(body)[0] || []
      if (field) {
        message = `${field}: ${[].concat(messages).join(' ')}`
      }
    }
  } else if (error.message) {
    message = error.message
  }

  const wrapped = new Error(message)
  wrapped.status = status
  wrapped.fields = body && typeof body === 'object' ? body : {}
  return wrapped
}

// DRF may return a plain list or a paginated { results } object.
function asList(data) {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.results)) return data.results
  return []
}

// Get all closings for the signed-in user
export async function getClosingDeals() {
  try {
    const { data } = await api.get('/closings/')
    return asList(data).map(fromApi)
  } catch (error) {
    throw toError(error, 'Unable to load closing data.')
  }
}

// Get the closing for one lead (lead code, e.g. LEAD-0001), or null
export async function getClosingDealByLeadId(leadId) {
  if (!leadId) throw new Error('Lead ID is required.')

  try {
    const { data } = await api.get('/closings/', { params: { lead_id: leadId } })
    const [first] = asList(data)
    return first ? fromApi(first) : null
  } catch (error) {
    throw toError(error, 'Unable to load closing data.')
  }
}

// Create a closing for a lead. Returns the existing one if it was already created.
export async function addClosingDeal(leadId, data) {
  if (!leadId) throw new Error('Lead ID is required.')
  if (!data?.product?.trim()) throw new Error('Product name is required.')

  try {
    const payload = {
      lead_id: leadId,
      ...toApi({
        closingDate: new Date().toISOString().split('T')[0],
        billingStatus: 'Pending',
        ...data,
      }),
    }
    const { data: created } = await api.post('/closings/', payload)
    return fromApi(created)
  } catch (error) {
    if (error.response?.status === 409) {
      const existing = await getClosingDealByLeadId(leadId)
      if (existing) return existing
    }
    throw toError(error, 'Unable to save closing data.')
  }
}

// Update a closing (partial update)
export async function updateClosingDeal(closingId, data) {
  if (!closingId) throw new Error('Deal ID is required.')

  try {
    const { data: updated } = await api.patch(`/closings/${closingId}/`, toApi(data))
    return fromApi(updated)
  } catch (error) {
    throw toError(error, 'Unable to update closing data.')
  }
}

// Delete a closing
export async function deleteClosingDeal(closingId) {
  if (!closingId) throw new Error('Deal ID is required.')

  try {
    await api.delete(`/closings/${closingId}/`)
    return true
  } catch (error) {
    throw toError(error, 'Unable to delete closing data.')
  }
}
