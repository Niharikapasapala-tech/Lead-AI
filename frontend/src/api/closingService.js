
const STORAGE_KEY = 'lead-pilot-closing-v1'

// Read completed deals from localStorage
function getStoredDeals() {
  try {
    const storedData = localStorage.getItem(STORAGE_KEY)
    return storedData ? JSON.parse(storedData) : []
  } catch {
    throw new Error('Unable to read closing data.')
  }
}

// Save completed deals to localStorage
function saveStoredDeals(deals) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(deals))
  } catch {
    throw new Error('Unable to save closing data.')
  }
}

// Get all completed deals
export async function getClosingDeals() {
  return getStoredDeals()
}

// Get one completed deal by lead ID
export async function getClosingDealByLeadId(leadId) {
  if (!leadId) {
    throw new Error('Lead ID is required.')
  }

  const deals = getStoredDeals()

  return deals.find(
    (deal) => String(deal.lead_id) === String(leadId)
  ) || null
}

// Add a completed deal
export async function addClosingDeal(leadId, data) {
  if (!leadId) {
    throw new Error('Lead ID is required.')
  }

  if (!data?.product?.trim()) {
    throw new Error('Product name is required.')
  }

  const deals = getStoredDeals()

  // Prevent duplicate transfers for the same lead
  const existingDeal = deals.find(
    (deal) => String(deal.lead_id) === String(leadId)
  )

  if (existingDeal) {
    return existingDeal
  }

  const newDeal = {
    id: crypto.randomUUID(),
    lead_id: leadId,
    name: data.name || '',
    email: data.email || '',
    phone: data.phone || '',
    product: data.product.trim(),
    orderSize: data.orderSize || '',
    description: data.description || '',
    billingAmount: data.billingAmount || '',
    billingStatus: data.billingStatus || 'Pending',
    closingDate: data.closingDate || new Date().toISOString().split('T')[0],
    nextFollowUp: data.nextFollowUp || '',
    status: 'Deal Completed',
    createdAt: new Date().toISOString(),
  }

  deals.push(newDeal)

  saveStoredDeals(deals)

  return newDeal
}

// Update a completed deal
export async function updateClosingDeal(dealId, data) {
  if (!dealId) {
    throw new Error('Deal ID is required.')
  }

  const deals = getStoredDeals()

  const dealIndex = deals.findIndex(
    (deal) => deal.id === dealId
  )

  if (dealIndex === -1) {
    throw new Error('Closing deal not found.')
  }

  deals[dealIndex] = {
    ...deals[dealIndex],
    ...data,
    updatedAt: new Date().toISOString(),
  }

  saveStoredDeals(deals)

  return deals[dealIndex]
}

// Delete a completed deal
export async function deleteClosingDeal(dealId) {
  if (!dealId) {
    throw new Error('Deal ID is required.')
  }

  const deals = getStoredDeals()

  const updatedDeals = deals.filter(
    (deal) => deal.id !== dealId
  )

  if (updatedDeals.length === deals.length) {
    throw new Error('Closing deal not found.')
  }

  saveStoredDeals(updatedDeals)

  return true
}
