//validationservice.js
import api from './apiClient'

const mapToBackend = (data, leadId) => ({
  lead_id: leadId,
  linkedin_url: data.linkedin_url || '',
  company_website: data.company_website || '',
  job_title: data.job_title || '',
  industry: data.industry || '',
  company_name: data.company?.companyName || data.company_name || '',
  company_location: data.company?.companyLocation || data.company_location || '',
  company_size: data.company?.companySize || data.company_size || '',
  company_description: data.company?.companyDescription || data.company_description || '',
  research_summary: data.research_summary || '',
  status: data.status || 'Pending',
})

const mapFromBackend = (backendValidation) => ({
  id: backendValidation.id || backendValidation.validation_id,
  lead_id: backendValidation.lead_id,
  linkedin_url: backendValidation.linkedin_url,
  company_website: backendValidation.company_website,
  job_title: backendValidation.job_title,
  industry: backendValidation.industry,
  company: {
    companyName: backendValidation.company_name,
    companyLocation: backendValidation.company_location,
    companySize: backendValidation.company_size,
    companyDescription: backendValidation.company_description,
  },
  research_summary: backendValidation.research_summary,
  status: backendValidation.status,
  created_at: backendValidation.created_at,
  updated_at: backendValidation.updated_at,
})

// GET validation for a lead
export async function getValidation(leadId) {
  if (!leadId) throw new Error('Lead ID is required.')
  try {
    const response = await api.get('/validations/', { params: { lead_id: leadId } })
    // Backend may return array or single object
    const data = Array.isArray(response.data) ? response.data[0] : response.data
    return data ? mapFromBackend(data) : null
  } catch (error) {
    if (error.response?.status === 404) return null
    throw error
  }
}

// POST create validation
export async function createValidation(leadId, data) {
  if (!leadId) throw new Error('Lead ID is required.')
  const payload = mapToBackend(data, leadId)
  
  // Validate required fields
  if (!payload.linkedin_url?.trim()) throw new Error('LinkedIn URL is required.')
  if (!payload.job_title?.trim()) throw new Error('Job title is required.')
  if (!payload.industry?.trim()) throw new Error('Industry is required.')
  
  const response = await api.post('/validations/', payload)
  return mapFromBackend(response.data)
}

// PATCH update validation
export async function updateValidation(leadId, data) {
  if (!leadId) throw new Error('Lead ID is required.')
  
  const allowedFields = [
    'linkedin_url', 'company_website', 'job_title', 'industry',
    'company_name', 'company_location', 'company_size', 'company_description',
    'research_summary', 'status'
  ]
  
  const payload = {}
  for (const key of allowedFields) {
    if (data[key] !== undefined) payload[key] = data[key]
  }
  if (data.company) {
    if (data.company.companyName !== undefined) payload.company_name = data.company.companyName
    if (data.company.companyLocation !== undefined) payload.company_location = data.company.companyLocation
    if (data.company.companySize !== undefined) payload.company_size = data.company.companySize
    if (data.company.companyDescription !== undefined) payload.company_description = data.company.companyDescription
  }
  
  const response = await api.patch(`/validations/${leadId}/`, payload)
  return mapFromBackend(response.data)
}