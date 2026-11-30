
const STORAGE_KEY = 'lead-pilot-validation-v1'

const delay = (ms = 300) =>
  new Promise((resolve) => setTimeout(resolve, ms))

const createError = (status, message, fields = {}) => {
  const error = new Error(message)
  error.status = status
  error.fields = fields
  return error
}

const getStoredValidations = () => {
  try {
    const storedData = localStorage.getItem(STORAGE_KEY)
    return storedData ? JSON.parse(storedData) : {}
  } catch {
    throw createError(500, 'Unable to read validation data.')
  }
}

const saveStoredValidations = (validations) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(validations))
  } catch {
    throw createError(500, 'Unable to save validation data.')
  }
}

const validateData = (data) => {
  const fields = {}

  if (!data.linkedin_url?.trim()) {
    fields.linkedin_url = 'LinkedIn profile URL is required.'
  }

  if (!data.job_title?.trim()) {
    fields.job_title = 'Job title is required.'
  }

  if (!data.industry?.trim()) {
    fields.industry = 'Industry is required.'
  }

  if (Object.keys(fields).length > 0) {
    throw createError(400, 'Please complete the required fields.', fields)
  }
}

export async function getValidation(leadId) {
  await delay()

  if (!leadId) {
    throw createError(400, 'Lead ID is required.')
  }

  const validations = getStoredValidations()
  return validations[leadId] || null
}

export async function createValidation(leadId, data) {
  await delay()

  if (!leadId) {
    throw createError(400, 'Lead ID is required.')
  }

  validateData(data)

  const validations = getStoredValidations()

  if (validations[leadId]) {
    throw createError(409, 'Validation already exists for this lead.')
  }

  const now = new Date().toISOString()

  const newValidation = {
    lead_id: leadId,
    linkedin_url: data.linkedin_url || '',
    company_website: data.company_website || '',
    job_title: data.job_title || '',
    industry: data.industry || '',
    company: {
      companyName: data.company?.companyName || '',
      companyLocation: data.company?.companyLocation || '',
      companySize: data.company?.companySize || '',
      companyDescription: data.company?.companyDescription || '',
    },
    research_summary: data.research_summary || '',
    status: data.status || 'Pending',
    createdAt: now,
    updatedAt: now,
  }

  validations[leadId] = newValidation
  saveStoredValidations(validations)

  return newValidation
}

export async function updateValidation(leadId, data) {
  await delay()

  if (!leadId) {
    throw createError(400, 'Lead ID is required.')
  }

  const validations = getStoredValidations()
  const existingValidation = validations[leadId]

  if (!existingValidation) {
    throw createError(404, 'Validation record not found.')
  }

  const updatedValidation = {
    ...existingValidation,
    ...data,
    company: {
      ...existingValidation.company,
      ...(data.company || {}),
    },
    updatedAt: new Date().toISOString(),
  }

  validations[leadId] = updatedValidation
  saveStoredValidations(validations)

  return updatedValidation
}
