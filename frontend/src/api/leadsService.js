
import api from './apiClient'

// Fired after any successful lead change (create, update, delete, status,
// CSV import) so screens such as the dashboard can reload their numbers.
export const LEADS_CHANGED_EVENT = 'leads:changed'

export function notifyLeadsChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(LEADS_CHANGED_EVENT))
  }
}

// Convert frontend lead fields into Django API fields.
function mapToBackend(lead = {}) {
  const data = {}

  const fieldMap = {
    name: 'name',
    email: 'email',
    phone: 'phone',
    company: 'company',
    source: 'source',
    city: 'city',
    budget: 'budget',
    tags: 'tags',
    notes: 'note',
    note: 'note',
  }

  // Copy only fields that were actually provided.
  Object.entries(fieldMap).forEach(([frontendKey, backendKey]) => {
    if (
      Object.prototype.hasOwnProperty.call(lead, frontendKey) &&
      lead[frontendKey] !== undefined
    ) {
      data[backendKey] = lead[frontendKey]
    }
  })

  // Support followUpAt, followUpDate and follow_up_date.
  const followUpFields = [
    'followUpAt',
    'followUpDate',
    'follow_up_date',
  ]

  const providedFollowUpField = followUpFields.find((field) =>
    Object.prototype.hasOwnProperty.call(lead, field)
  )

  if (providedFollowUpField) {
    data.follow_up_date = formatDateForBackend(
      lead[providedFollowUpField]
    )
  }

  return data
}

// Django DateField requires YYYY-MM-DD.
function formatDateForBackend(value) {
  if (value === null || value === undefined || value === '') {
    return null
  }

  // Handle JavaScript Date objects using local date values.
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      throw new Error('Invalid follow-up date.')
    }

    const year = value.getFullYear()
    const month = String(value.getMonth() + 1).padStart(2, '0')
    const day = String(value.getDate()).padStart(2, '0')

    return `${year}-${month}-${day}`
  }

  const dateString = String(value).trim()

  // Support YYYY-MM-DD and ISO date-time strings.
  const isoMatch = dateString.match(/^(\d{4})-(\d{2})-(\d{2})/)

  if (isoMatch) {
    const [, year, month, day] = isoMatch
    return validateDateParts(year, month, day)
  }

  // Support DD/MM/YYYY.
  const indianDateMatch = dateString.match(
    /^(\d{2})\/(\d{2})\/(\d{4})$/
  )

  if (indianDateMatch) {
    const [, day, month, year] = indianDateMatch
    return validateDateParts(year, month, day)
  }

  throw new Error(
    'Invalid follow-up date. Expected YYYY-MM-DD or DD/MM/YYYY.'
  )
}

// Validate date parts and return YYYY-MM-DD.
function validateDateParts(year, month, day) {
  const yearNumber = Number(year)
  const monthNumber = Number(month)
  const dayNumber = Number(day)

  const date = new Date(yearNumber, monthNumber - 1, dayNumber)

  if (
    date.getFullYear() !== yearNumber ||
    date.getMonth() !== monthNumber - 1 ||
    date.getDate() !== dayNumber
  ) {
    throw new Error('Invalid follow-up date.')
  }

  return `${year}-${month}-${day}`
}

// Convert Django response fields into frontend fields.
function mapFromBackend(lead = {}) {
  return {
    ...lead,
    id: lead.id ?? lead.lead_code,
    notes: lead.note ?? lead.notes ?? '',
    followUpAt:
      lead.follow_up_date ??
      lead.followUpAt ??
      lead.followUpDate ??
      '',
    createdAt: lead.created_at ?? lead.createdAt ?? '',
    updatedAt: lead.updated_at ?? lead.updatedAt ?? '',
  }
}

// Convert UI sort and filter values into Django query parameters.
function buildListParams(params = {}) {
  const query = {}

  const sortMap = {
    Newest: '-created_at',
    Oldest: 'created_at',
    'Score: high to low': '-score',
    'Score: low to high': 'score',
  }

  const categories = ['Hot', 'Warm', 'Cold']
  const statuses = ['New', 'Contacted', 'Qualified', 'Won', 'Lost']

  if (params.search) {
    query.search = params.search
  }

  if (params.sort && sortMap[params.sort]) {
    query.ordering = sortMap[params.sort]
  }

  if (categories.includes(params.filter)) {
    query.category = params.filter
  }

  if (statuses.includes(params.filter)) {
    query.status = params.filter
  }

  if (params.page) {
    query.page = params.page
  }

  if (params.pageSize) {
    query.page_size = params.pageSize
  }

  return query
}

// Extract lead arrays from different API response formats.
function extractLeads(responseData) {
  if (Array.isArray(responseData)) {
    return responseData
  }

  if (Array.isArray(responseData?.items)) {
    return responseData.items
  }

  if (Array.isArray(responseData?.results)) {
    return responseData.results
  }

  return []
}

// Backend supports page sizes of 10, 25 or 50.
const MAX_PAGE_SIZE = 50

// Get leads.
// If no page size is supplied, or the requested page size is above 50,
// fetch all pages and return the complete lead list.
export async function listLeads(params = {}) {
  const wantsAll =
    !params.pageSize || params.pageSize > MAX_PAGE_SIZE

  // Fetch only the requested page.
  if (!wantsAll) {
    const response = await api.get('/leads/', {
      params: buildListParams(params),
    })

    const responseData = response.data
    const leads = extractLeads(responseData)

    return {
      items: leads.map(mapFromBackend),
      total:
        responseData?.total ??
        responseData?.count ??
        leads.length,
    }
  }

  // Fetch every page.
  const allLeads = []
  let page = 1
  let total = 0

  while (true) {
    const response = await api.get('/leads/', {
      params: buildListParams({
        ...params,
        page,
        pageSize: MAX_PAGE_SIZE,
      }),
    })

    const responseData = response.data
    const pageLeads = extractLeads(responseData)

    allLeads.push(...pageLeads)

    total =
      responseData?.total ??
      responseData?.count ??
      allLeads.length

    // Stop when there is no next page or the current page is empty.
    if (!responseData?.next || pageLeads.length === 0) {
      break
    }

    page += 1
  }

  return {
    items: allLeads.map(mapFromBackend),
    total,
  }
}

// Get one lead.
export async function getLead(id) {
  if (!id) {
    throw new Error('Lead ID is required.')
  }

  const response = await api.get(
    `/leads/${encodeURIComponent(id)}/`
  )

  return mapFromBackend(response.data)
}

// Create a lead.
export async function createLead(leadData) {
  if (!leadData?.name?.trim()) {
    throw new Error('Lead name is required.')
  }

  const payload = mapToBackend(leadData)

  const response = await api.post('/leads/', payload)

  notifyLeadsChanged()

  return mapFromBackend(response.data)
}

// Update an existing lead using PATCH.
export async function updateLead(id, updates) {
  if (!id) {
    throw new Error('Lead ID is required.')
  }

  const payload = mapToBackend(updates)

  const response = await api.patch(
    `/leads/${encodeURIComponent(id)}/`,
    payload
  )

  notifyLeadsChanged()

  return mapFromBackend(response.data)
}

// Delete a lead.
export async function deleteLead(id) {
  if (!id) {
    throw new Error('Lead ID is required.')
  }

  await api.delete(
    `/leads/${encodeURIComponent(id)}/`
  )

  notifyLeadsChanged()

  return true
}

// Change the status of a lead.
export async function changeLeadStatus(id, status) {
  if (!id) {
    throw new Error('Lead ID is required.')
  }

  if (!status) {
    throw new Error('Status is required.')
  }

  const response = await api.post(
    `/leads/${encodeURIComponent(id)}/status/`,
    { status }
  )

  notifyLeadsChanged()

  return mapFromBackend(response.data)
}

// Dashboard numbers: GET /leads/stats/ (returned as is).
// { total, hot, warm, cold, converted, conversion_rate, by_source }
export async function getLeadStats() {
  const response = await api.get('/leads/stats/')

  return response.data
}

// Dashboard follow-ups: GET /follow-ups/?due=...
// Returns { count, results }.
export async function listFollowUps(due) {
  const response = await api.get('/follow-ups/', { params: { due } })
  const data = response.data
  const results = Array.isArray(data?.results) ? data.results : []

  return {
    count: data?.count ?? results.length,
    results,
  }
}

// Get activity history for one lead.
export async function getLeadActivities(id, page = 1) {
  if (!id) {
    throw new Error('Lead ID is required.')
  }

  const response = await api.get(
    `/leads/${encodeURIComponent(id)}/activity/`,
    {
      params: { page },
    }
  )

  return response.data
}
