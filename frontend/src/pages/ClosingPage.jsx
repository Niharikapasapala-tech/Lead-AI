import { useEffect, useState } from 'react'
import { listLeads } from '../api/leadsService.js'
import { getAllCallbacks } from '../api/callbacksService.js'
import {
  getClosingDeals,
  addClosingDeal,
  updateClosingDeal,
} from '../api/closingService.js'
import './ClosingPage.css'

const ELIGIBLE_STATUSES = ['completed', 'Completed', 'Deal Completed']

function ClosingPage() {
  const [customers, setCustomers] = useState([])
  const [selectedPendingId, setSelectedPendingId] = useState(null)
  const [selectedClosingId, setSelectedClosingId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [savingId, setSavingId] = useState(null)

  async function loadCustomers() {
    try {
      setLoading(true)
      setError('')

      const [leadResult, callbacks, closingDeals] = await Promise.all([
        listLeads(),
        getAllCallbacks(),
        getClosingDeals(),
      ])

      const leads = leadResult.items || []

      const eligibleCustomers = leads
        .map((lead) => {
          const leadCallbacks = callbacks.filter(
            (c) => String(c.lead_id) === String(lead.id)
          )
          const latest = [...leadCallbacks].sort((a, b) => a.id - b.id).pop()

          if (!ELIGIBLE_STATUSES.includes(latest?.status)) return null

          const closingDeal = closingDeals.find(
            (d) => String(d.lead_id) === String(lead.id)
          )

          return {
            ...lead,
            callback: latest,
            transferredToClosing: Boolean(closingDeal),
            closingDeal: closingDeal || null,
            closingDetails: {
              description: closingDeal?.description || '',
              billingAmount: closingDeal?.billingAmount || '',
              closingDate: closingDeal?.closingDate || '',
            },
          }
        })
        .filter(Boolean)

      setCustomers(eligibleCustomers)

      const pendingList = eligibleCustomers.filter((c) => !c.transferredToClosing)
      const closingList = eligibleCustomers.filter((c) => c.transferredToClosing)

      setSelectedPendingId((current) =>
        current && pendingList.some((c) => c.id === current)
          ? current
          : pendingList[0]?.id || null
      )

      setSelectedClosingId((current) =>
        current && closingList.some((c) => c.id === current)
          ? current
          : closingList[0]?.id || null
      )
    } catch (err) {
      setError(err.message || 'Unable to load closing customers.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCustomers()
  }, [])

  async function handleTransfer(customer) {
    const confirmed = window.confirm(
      `Transfer ${customer.name} (${customer.id}) to Closing?`
    )
    if (!confirmed) return

    try {
      setSavingId(customer.id)
      setError('')
      await addClosingDeal(customer.id, { status: 'awaiting_transfer' })
      await loadCustomers()
    } catch (err) {
      setError(
        err.response?.data ? JSON.stringify(err.response.data) : err.message
      )
    } finally {
      setSavingId(null)
    }
  }

  function handleClosingDetailsChange(leadId, field, value) {
    setCustomers((prev) =>
      prev.map((c) =>
        String(c.id) === String(leadId)
          ? { ...c, closingDetails: { ...c.closingDetails, [field]: value } }
          : c
      )
    )
  }

  async function handleSaveClosingDetails(customer) {
    try {
      setSavingId(customer.id)
      setError('')
      const details = customer.closingDetails

      await updateClosingDeal(customer.closingDeal.id, {
        status: 'completed',
        description: details.description,
        billingAmount: details.billingAmount,
        closingDate:
          details.closingDate || new Date().toISOString().split('T')[0],
      })

      await loadCustomers()
      alert('Closing details saved successfully.')
    } catch (err) {
      setError(err.message || 'Unable to save closing details.')
    } finally {
      setSavingId(null)
    }
  }

  if (loading) {
    return <div className="closing-page">Loading closing customers...</div>
  }

  const pending = customers.filter((c) => !c.transferredToClosing)
  const transferred = customers.filter((c) => c.transferredToClosing)
  const activePending = pending.find((c) => c.id === selectedPendingId)
  const activeClosing = transferred.find((c) => c.id === selectedClosingId)

  return (
    <div className="closing-page">
      <div className="closing-header">
        <div>
          <h1>Closing</h1>
          <p>Manage customers whose deals are completed.</p>
        </div>
        <span className="closing-count">
          {transferred.length} Completed {transferred.length === 1 ? 'Deal' : 'Deals'}
        </span>
      </div>

      {error && (
        <p role="alert" className="closing-error">
          {error}
        </p>
      )}

      <section className="closing-section">
        <h2>Awaiting Transfer Confirmation</h2>

        {pending.length === 0 ? (
          <p className="empty-msg">No customers are currently awaiting transfer.</p>
        ) : (
          <div className="closing-workspace">
            <div className="closing-selector">
              <label htmlFor="pending-lead-select">Select Customer:</label>
              <select
                id="pending-lead-select"
                value={selectedPendingId || ''}
                onChange={(e) => setSelectedPendingId(e.target.value)}
              >
                {pending.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} - Lead {c.id}
                  </option>
                ))}
              </select>
              <span className="closing-count-pill">{pending.length} Awaiting</span>
            </div>

            {activePending && (
              <article className="closing-card active-card">
                <div className="closing-card-header">
                  <div className="closing-avatar">
                    {activePending.name?.charAt(0) || '?'}
                  </div>
                  <div>
                    <h2>{activePending.name}</h2>
                    <span>Lead ID: {activePending.id}</span>
                  </div>
                </div>

                <div className="closing-details">
                  <p><strong>Email:</strong> {activePending.email || 'Not available'}</p>
                  <p><strong>Phone:</strong> {activePending.phone || 'Not available'}</p>
                  <p><strong>Status:</strong> Deal Completed</p>
                </div>

                <button
                  type="button"
                  className="closing-transfer-button"
                  disabled={savingId === activePending.id}
                  onClick={() => handleTransfer(activePending)}
                >
                  {savingId === activePending.id ? 'Transferring...' : 'Transfer to Closing'}
                </button>
              </article>
            )}
          </div>
        )}
      </section>

      <section className="closing-section">
        <h2>Customers in Closing</h2>

        {transferred.length === 0 ? (
          <p className="empty-msg">No customers have been transferred to Closing yet.</p>
        ) : (
          <div className="closing-workspace">
            <div className="closing-selector">
              <label htmlFor="closing-lead-select">Select Customer:</label>
              <select
                id="closing-lead-select"
                value={selectedClosingId || ''}
                onChange={(e) => setSelectedClosingId(e.target.value)}
              >
                {transferred.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} - Lead {c.id}
                  </option>
                ))}
              </select>
              <span className="closing-count-pill">{transferred.length} Total</span>
            </div>

            {activeClosing && (
              <article className="closing-card active-card">
                <div className="closing-card-header">
                  <div className="closing-avatar">
                    {activeClosing.name?.charAt(0) || '?'}
                  </div>
                  <div>
                    <h2>{activeClosing.name}</h2>
                    <span>Lead ID: {activeClosing.id}</span>
                  </div>
                </div>

                <div className="closing-details">
                  <p><strong>Email:</strong> {activeClosing.email || 'Not available'}</p>
                  <p><strong>Phone:</strong> {activeClosing.phone || 'Not available'}</p>

                  <label>
                    Deal Description
                    <textarea
                      value={activeClosing.closingDetails.description}
                      onChange={(e) =>
                        handleClosingDetailsChange(activeClosing.id, 'description', e.target.value)
                      }
                      placeholder="Enter notes about the deal..."
                    />
                  </label>

                  <div className="closing-form-row">
                    <label>
                      Billing Amount
                      <input
                        type="number"
                        value={activeClosing.closingDetails.billingAmount}
                        onChange={(e) =>
                          handleClosingDetailsChange(activeClosing.id, 'billingAmount', e.target.value)
                        }
                        placeholder="0"
                      />
                    </label>
                    <label>
                      Closing Date
                      <input
                        type="date"
                        value={activeClosing.closingDetails.closingDate}
                        onChange={(e) =>
                          handleClosingDetailsChange(activeClosing.id, 'closingDate', e.target.value)
                        }
                      />
                    </label>
                  </div>
                </div>

                <button
                  type="button"
                  className="save-closing-button"
                  disabled={savingId === activeClosing.id}
                  onClick={() => handleSaveClosingDetails(activeClosing)}
                >
                  {savingId === activeClosing.id ? 'Saving...' : 'Save Closing Details'}
                </button>
              </article>
            )}
          </div>
        )}
      </section>
    </div>
  )
}

export default ClosingPage