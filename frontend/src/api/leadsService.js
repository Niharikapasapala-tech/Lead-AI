
import { demoLeads } from '../data/demoLeads.js'

const STORAGE_KEY = 'lead-pilot-leads-v1'

const delay = (ms = 300) =>
  new Promise((resolve) => setTimeout(resolve, ms))

function createError(status, message, fields = {}) {
  return { status, message, fields }
}

// Add default values to sample and stored leads
function withDefaults(lead, index = 0) {
  return {
    ...lead,
    source: lead.source || lead.tags?.[0] || 'Website',
    notes: lead.notes || lead.tags?.slice(1).join(', ') || '',
    followUpAt: lead.followUpAt || '',
    followUpDone: Boolean(lead.followUpDone),
    createdAt:
      lead.createdAt ||
      new Date(Date.now() - index * 86400000).toISOString(),
  }
}

// Read leads from localStorage
function getStoredLeads() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)

    if (saved !== null) {
      const parsed = JSON.parse(saved)

      if (!Array.isArray(parsed)) {
        throw new Error('Stored leads data is invalid')
      }

      return parsed.map(withDefaults)
    }

    const initial = demoLeads.map(withDefaults)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initial))

    return initial
  } catch (error) {
    if (error.status) throw error
    throw createError(500, 'Unable to read leads from storage')
  }
}

// Save leads to localStorage
function saveStoredLeads(leads) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(leads))
  } catch {
    throw createError(500, 'Unable to save leads to storage')
  }
}

// Generate the next lead ID
function nextLeadId(leads) {
  const highest = leads.reduce((max, lead) => {
    const value =
      Number(String(lead.id || '').replace(/\D/g, '')) || 0

    return Math.max(max, value)
  }, 0)

  return `LEAD-${String(highest + 1).padStart(4, '0')}`
}

// Validate lead fields
function validateLead(data) {
  const fields = {}

  if (!String(data.name || '').trim()) {
    fields.name = 'Name is required'
  }

  if (!String(data.email || '').trim()) {
    fields.email = 'Email is required'
  } else if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())
  ) {
    fields.email = 'Enter a valid email address'
  }

  if (!String(data.phone || '').trim()) {
    fields.phone = 'Phone number is required'
  } else if (!/^\d{10}$/.test(data.phone.trim())) {
    fields.phone = 'Phone number must contain 10 digits'
  }

  if (Object.keys(fields).length > 0) {
    throw createError(400, 'Please check the entered details', fields)
  }
}

// 1. List leads with search, filter, sorting and pagination
export async function listLeads({
  search = '',
  status = 'All',
  sort = 'Newest',
  page = 1,
  pageSize = 10,
} = {}) {
  await delay()

  try {
    let leads = getStoredLeads()
    const query = String(search).trim().toLowerCase()

    if (query) {
      leads = leads.filter((lead) =>
        [lead.name, lead.email, lead.phone, lead.company].some(
          (value) =>
            String(value || '').toLowerCase().includes(query)
        )
      )
    }

    if (status !== 'All') {
      leads = leads.filter((lead) => lead.status === status)
    }

    leads = [...leads]

    switch (sort) {
      case 'Oldest':
        leads.sort(
          (a, b) =>
            new Date(a.createdAt || 0) -
            new Date(b.createdAt || 0)
        )
        break

      case 'Score: high to low':
        leads.sort((a, b) => (b.score || 0) - (a.score || 0))
        break

      case 'Score: low to high':
        leads.sort((a, b) => (a.score || 0) - (b.score || 0))
        break

      default:
        leads.sort(
          (a, b) =>
            new Date(b.createdAt || 0) -
            new Date(a.createdAt || 0)
        )
    }

    const total = leads.length
    const safePageSize = Math.max(1, Number(pageSize) || 10)
    const totalPages = Math.ceil(total / safePageSize)

    const safePage = Math.max(
      1,
      Math.min(Number(page) || 1, Math.max(1, totalPages))
    )

    const start = (safePage - 1) * safePageSize

    return {
      items: leads.slice(start, start + safePageSize),
      total,
    }
  } catch (error) {
    if (error.status) throw error
    throw createError(500, 'Unable to load leads')
  }
}

// 2. Get one lead by ID
export async function getLead(id) {
  await delay()

  try {
    const lead = getStoredLeads().find((item) => item.id === id)

    if (!lead) {
      throw createError(404, 'Lead not found')
    }

    return lead
  } catch (error) {
    if (error.status) throw error
    throw createError(500, 'Unable to get lead')
  }
}

// 3. Create a new lead
export async function createLead(data) {
  await delay()

  try {
    validateLead(data)

    const leads = getStoredLeads()
    const now = new Date().toISOString()

    const newLead = {
      ...withDefaults(data),
      id: nextLeadId(leads),
      createdAt: now,
      updatedAt: now,
      score: data.score ?? 0,
      tags: data.tags ?? [],
      followUpDone: Boolean(data.followUpDone),
    }

    saveStoredLeads([newLead, ...leads])

    return newLead
  } catch (error) {
    if (error.status) throw error
    throw createError(500, 'Unable to create lead')
  }
}

// 4. Update an existing lead
export async function updateLead(id, data) {
  await delay()

  try {
    const leads = getStoredLeads()
    const index = leads.findIndex((item) => item.id === id)

    if (index === -1) {
      throw createError(404, 'Lead not found')
    }

    const updatedData = {
      ...leads[index],
      ...data,
    }

    validateLead(updatedData)

    const updatedLead = {
      ...updatedData,
      id,
      updatedAt: new Date().toISOString(),
    }

    leads[index] = updatedLead
    saveStoredLeads(leads)

    return updatedLead
  } catch (error) {
    if (error.status) throw error
    throw createError(500, 'Unable to update lead')
  }
}

// 5. Delete a lead
export async function deleteLead(id) {
  await delay()

  try {
    const leads = getStoredLeads()
    const exists = leads.some((item) => item.id === id)

    if (!exists) {
      throw createError(404, 'Lead not found')
    }

    saveStoredLeads(leads.filter((item) => item.id !== id))

    return
  } catch (error) {
    if (error.status) throw error
    throw createError(500, 'Unable to delete lead')
  }
}
