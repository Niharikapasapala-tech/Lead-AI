import { demoLeads } from './demoLeads.js'

const STORAGE_KEY = 'lead-pilot-leads-v1'

function withDefaults(lead, index = 0) {
  return {
    ...lead,
    source: lead.source || lead.tags?.[0] || 'Website',
    notes: lead.notes || lead.tags?.slice(1).join(', ') || '',
    followUpAt: lead.followUpAt || '',
    followUpDone: Boolean(lead.followUpDone),
    createdAt: lead.createdAt || new Date(Date.now() - index * 86400000).toISOString(),
  }
}

export function getLeads() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) {
      const parsed = JSON.parse(saved)
      if (Array.isArray(parsed)) return parsed
    }
    const initial = demoLeads.map(withDefaults)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initial))
    return initial
  } catch {
    return demoLeads.map(withDefaults)
  }
}

export function saveLeads(leads) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(leads))
}

export function nextLeadId(leads) {
  const highest = leads.reduce((max, lead) => {
    const value = Number(String(lead.id || '').replace(/\D/g, '')) || 0
    return Math.max(max, value)
  }, 0)
  return `LEAD-${String(highest + 1).padStart(4, '0')}`
}
