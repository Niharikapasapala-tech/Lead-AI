
import { useEffect, useState } from 'react'
import { listLeads } from '../api/leadsService'
import './ClosingPage.css'

const CALLBACK_STORAGE_KEY = 'lead-pilot-callbacks-v1'
const CLOSING_STORAGE_KEY = 'lead-pilot-closing-v1'

function readStorage(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || '{}')
  } catch {
    return {}
  }
}

function saveStorage(key, data) {
  localStorage.setItem(key, JSON.stringify(data))
}

function ClosingPage() {
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [savingId, setSavingId] = useState(null)

  async function loadCustomers() {
    try {
      setLoading(true)
      setError('')

      const result = await listLeads()
      const leads = result.items || []

      const callbackData = readStorage(CALLBACK_STORAGE_KEY)
      const closingData = readStorage(CLOSING_STORAGE_KEY)

      const eligibleCustomers = leads
        .filter((lead) => {
          const callback = callbackData[String(lead.id)]
          return callback?.status === 'Deal Completed'
        })
        .map((lead) => {
          const callback = callbackData[String(lead.id)]
          const closing = closingData[String(lead.id)] || {}

          return {
            ...lead,
            callback,
            transferredToClosing: Boolean(callback.transferredToClosing),
            closingDetails: closing,
          }
        })

      setCustomers(eligibleCustomers)
    } catch (err) {
      setError(err.message || 'Unable to load closing customers.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCustomers()
  }, [])

  function handleTransfer(customer) {
    const confirmed = window.confirm(
      `Are you sure you want to transfer ${customer.name} (${customer.id}) to Closing?`
    )

    if (!confirmed) return

    try {
      setSavingId(customer.id)

      const callbackData = readStorage(CALLBACK_STORAGE_KEY)
      const leadId = String(customer.id)
      const existingRecord = callbackData[leadId] || {}

      callbackData[leadId] = {
        ...existingRecord,
        transferredToClosing: true,
        transferredAt: new Date().toISOString(),
      }

      saveStorage(CALLBACK_STORAGE_KEY, callbackData)
      loadCustomers()
    } catch (err) {
      setError(err.message || 'Unable to transfer customer.')
    } finally {
      setSavingId(null)
    }
  }

  function handleClosingDetailsChange(leadId, field, value) {
    setCustomers((previous) =>
      previous.map((customer) =>
        customer.id === leadId
          ? {
              ...customer,
              closingDetails: {
                ...customer.closingDetails,
                [field]: value,
              },
            }
          : customer
      )
    )
  }

  function handleSaveClosingDetails(customer) {
    try {
      const closingData = readStorage(CLOSING_STORAGE_KEY)

      closingData[String(customer.id)] = customer.closingDetails

      saveStorage(CLOSING_STORAGE_KEY, closingData)

      alert('Closing details saved successfully.')
    } catch (err) {
      setError(err.message || 'Unable to save closing details.')
    }
  }

  if (loading) {
    return <div className="closing-page">Loading closing customers...</div>
  }

  const transferredCustomers = customers.filter(
    (customer) => customer.transferredToClosing
  )

  const pendingCustomers = customers.filter(
    (customer) => !customer.transferredToClosing
  )

  return (
    <div className="closing-page">
      <div className="closing-header">
        <div>
          <h1>Closing</h1>
          <p>Manage customers whose deals are completed.</p>
        </div>

        <span className="closing-count">
          {transferredCustomers.length} Completed{' '}
          {transferredCustomers.length === 1 ? 'Deal' : 'Deals'}
        </span>
      </div>

      {error && <p className="closing-error">{error}</p>}

      <h2>Awaiting Transfer Confirmation</h2>

      {pendingCustomers.length === 0 ? (
        <p>No customers are currently awaiting transfer.</p>
      ) : (
        <div className="closing-grid">
          {pendingCustomers.map((customer) => (
            <article className="closing-card" key={customer.id}>
              <h2>{customer.name}</h2>
              <p><strong>Lead ID:</strong> {customer.id}</p>
              <p><strong>Email:</strong> {customer.email}</p>
              <p><strong>Phone:</strong> {customer.phone}</p>
              <p><strong>Status:</strong> Deal Completed</p>

              <button
                type="button"
                className="closing-transfer-button"
                disabled={savingId === customer.id}
                onClick={() => handleTransfer(customer)}
              >
                {savingId === customer.id
                  ? 'Transferring...'
                  : 'Transfer to Closing'}
              </button>
            </article>
          ))}
        </div>
      )}

      <h2>Customers in Closing</h2>

      {transferredCustomers.length === 0 ? (
        <p>No customers have been transferred to Closing yet.</p>
      ) : (
        <div className="closing-grid">
          {transferredCustomers.map((customer) => (
            <article className="closing-card" key={customer.id}>
              <div className="closing-card-header">
                <div className="closing-avatar">
                  {customer.name?.charAt(0)}
                </div>

                <div>
                  <h2>{customer.name}</h2>
                  <span>Transferred to Closing</span>
                </div>
              </div>

              <div className="closing-details">
                <p><strong>Lead ID:</strong> {customer.id}</p>
                <p><strong>Email:</strong> {customer.email}</p>
                <p><strong>Phone:</strong> {customer.phone}</p>

                <label>
                  Product Name
                  <input
                    value={customer.closingDetails.product || ''}
                    onChange={(e) =>
                      handleClosingDetailsChange(
                        customer.id,
                        'product',
                        e.target.value
                      )
                    }
                    placeholder="Enter product name"
                  />
                </label>

                <label>
                  Order Quantity / Size
                  <input
                    value={customer.closingDetails.orderSize || ''}
                    onChange={(e) =>
                      handleClosingDetailsChange(
                        customer.id,
                        'orderSize',
                        e.target.value
                      )
                    }
                    placeholder="Enter order quantity or size"
                  />
                </label>

                <label>
                  Deal Description
                  <textarea
                    value={customer.closingDetails.description || ''}
                    onChange={(e) =>
                      handleClosingDetailsChange(
                        customer.id,
                        'description',
                        e.target.value
                      )
                    }
                    placeholder="Enter deal description"
                  />
                </label>

                <label>
                  Billing Amount
                  <input
                    type="number"
                    min="0"
                    value={customer.closingDetails.billingAmount || ''}
                    onChange={(e) =>
                      handleClosingDetailsChange(
                        customer.id,
                        'billingAmount',
                        e.target.value
                      )
                    }
                    placeholder="Enter billing amount"
                  />
                </label>

                <label>
                  Billing Status
                  <select
                    value={customer.closingDetails.billingStatus || ''}
                    onChange={(e) =>
                      handleClosingDetailsChange(
                        customer.id,
                        'billingStatus',
                        e.target.value
                      )
                    }
                  >
                    <option value="">Select billing status</option>
                    <option value="Pending">Pending</option>
                    <option value="Paid">Paid</option>
                    <option value="Partially Paid">Partially Paid</option>
                  </select>
                </label>

                <label>
                  Closing Date
                  <input
                    type="date"
                    value={customer.closingDetails.closingDate || ''}
                    onChange={(e) =>
                      handleClosingDetailsChange(
                        customer.id,
                        'closingDate',
                        e.target.value
                      )
                    }
                  />
                </label>

                <label>
                  Next Follow-up Date
                  <input
                    type="date"
                    value={customer.closingDetails.nextFollowUp || ''}
                    onChange={(e) =>
                      handleClosingDetailsChange(
                        customer.id,
                        'nextFollowUp',
                        e.target.value
                      )
                    }
                  />
                </label>
              </div>

              <button
                type="button"
                onClick={() => handleSaveClosingDetails(customer)}
              >
                Save Closing Details
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

export default ClosingPage
