
import api from './apiClient'

// GET: Retrieve validation details for a lead.
export async function getValidation(leadId) {
  if (!leadId) {
    throw new Error('Lead ID is required.')
  }

  try {
    const response = await api.get('/validations/', {
      params: { lead_id: leadId },
    })

    const validations = Array.isArray(response.data)
      ? response.data
      : response.data?.results || []

    return validations[0] || null
  } catch (error) {
    throw normalizeError(error)
  }
} 

// POST: Create a validation.
export async function createValidation(leadId, data) {
  if (!leadId) {
    throw new Error('Lead ID is required.')
  }

  try {
    const response = await api.post(
      '/validations/',
      toApi(leadId, data),
    )

    return response.data
  } catch (error) {
    throw normalizeError(error)
  }
}

// PATCH: Update an existing validation.
export async function updateValidation(id, data) {
  if (!id) {
    throw new Error('Validation ID is required.')
  }

  try {
    const response = await api.patch(
      `/validations/${id}/`,
      toApi(null, data),
    )

    return response.data
  } catch (error) {
    throw normalizeError(error)
  }
}

// Convert frontend form data into backend API fields.
function toApi(leadId, data = {}) {
  const payload = {
    website: data.company_website ?? '',
    location: data.company?.companyLocation ?? '',
    industry: data.industry ?? '',
    validation_status: data.status ?? 'Pending',
    validation_remarks: data.research_summary ?? '',
  }

  if (leadId !== null && leadId !== undefined) {
    payload.lead_id = leadId
  }

  return payload
}

// Format API errors for the frontend.
function normalizeError(error) {
  const responseData = error.response?.data

  const normalized = new Error(
    responseData?.detail ||
      responseData?.message ||
      error.message ||
      'Validation request failed.',
  )

  normalized.status = error.response?.status || error.status

  normalized.fields =
    responseData && typeof responseData === 'object'
      ? responseData
      : {}

  return normalized
}
