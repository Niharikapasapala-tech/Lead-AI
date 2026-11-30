
import { useEffect, useState } from 'react'
import { listLeads } from '../api/leadsService.js'
import {
  getAllCallbacks,
  updateCallback,
} from '../api/callbacksService.js'
import {
  getClosingDeals,
  addClosingDeal,
  updateClosingDeal,
} from '../api/closingService.js'
import './ClosingPage.css'

function ClosingPage() {
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [savingId, setSavingId] = useState(null)

  async function loadCustomers() {
    try {
      setLoading(true)
      setError('')

      const [leadResult, callbacks, closingDeals] =
        await Promise.all([
          listLeads(),
          getAllCallbacks(),
          getClosingDeals(),
        ])

      const leads = leadResult.items || []

      const eligibleCustomers = leads
        .map((lead) => {
          const leadCallbacks = callbacks.filter(
            (callback) =>
              String(callback.lead_id) === String(lead.id)
          )

          const latestCallback =
            leadCallbacks[leadCallbacks.length - 1]

          if (latestCallback?.status !== 'Deal Completed') {
            return null
          }

          const closingDeal = closingDeals.find(
            (deal) =>
              String(deal.lead_id) === String(lead.id)
          )

          return {
            ...lead,
            callback: latestCallback,
            transferredToClosing: Boolean(
              latestCallback.transferredToClosing ||
              closingDeal
            ),
            closingDeal: closingDeal || null,
            closingDetails: {
              product: closingDeal?.product || '',
              orderSize: closingDeal?.orderSize || '',
              description: closingDeal?.description || '',
              billingAmount: closingDeal?.billingAmount || '',
              billingStatus: closingDeal?.billingStatus || 'Pending',
              closingDate: closingDeal?.closingDate || '',
              nextFollowUp: closingDeal?.nextFollowUp || '',
            },
          }
        })
        .filter(Boolean)

      setCustomers(eligibleCustomers)
    } catch (err) {
      setError(
        err.message || 'Unable to load closing customers.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCustomers()
  }, [])

  async function handleTransfer(customer) {
    const confirmed = window.confirm(
      `Are you sure you want to transfer ${customer.name} (${customer.id}) to Closing?`
    )

    if (!confirmed) return

    try {
      setSavingId(customer.id)
      setError('')

      await updateCallback(customer.callback.id, {
        transferredToClosing: true,
        transferredAt: new Date().toISOString(),
      })

      await loadCustomers()
    } catch (err) {
      setError(err.message || 'Unable to transfer customer.')
    } finally {
      setSavingId(null)
    }
  }

  function handleClosingDetailsChange(leadId, field, value) {
    setCustomers((previous) =>
      previous.map((customer) =>
        String(customer.id) === String(leadId)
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

  async function handleSaveClosingDetails(customer) {
    try {
      const details = customer.closingDetails

      if (!details.product?.trim()) {
        setError('Please enter the product name before saving.')
        return
      }

      setSavingId(customer.id)
      setError('')

      const dealData = {
        name: customer.name || '',
        email: customer.email || '',
        phone: customer.phone || '',
        product: details.product.trim(),
        orderSize: details.orderSize || '',
        description: details.description || '',
        billingAmount: details.billingAmount || '',
        billingStatus: details.billingStatus || 'Pending',
        closingDate:
          details.closingDate ||
          new Date().toISOString().split('T')[0],
        nextFollowUp: details.nextFollowUp || '',
      }

      if (customer.closingDeal) {
        await updateClosingDeal(
          customer.closingDeal.id,
          dealData
        )
      } else {
        await addClosingDeal(customer.id, dealData)
      }

      await loadCustomers()

      alert('Closing details saved successfully.')
    } catch (err) {
      setError(
        err.message || 'Unable to save closing details.'
      )
    } finally {
      setSavingId(null)
    }
  }

  if (loading) {
    return (
      <div className="closing-page">
        Loading closing customers...
      </div>
    )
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

      {error && (
        <p role="alert" className="closing-error">
          {error}
        </p>
      )}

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
                  {customer.name?.charAt(0) || '?'}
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
                    value={customer.closingDetails.product}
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
                    value={customer.closingDetails.orderSize}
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
                    value={customer.closingDetails.description}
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
                    value={customer.closingDetails.billingAmount}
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
                    value={customer.closingDetails.billingStatus}
                    onChange={(e) =>
                      handleClosingDetailsChange(
                        customer.id,
                        'billingStatus',
                        e.target.value
                      )
                    }
                  >
                    <option value="Pending">Pending</option>
                    <option value="Paid">Paid</option>
                    <option value="Partially Paid">
                      Partially Paid
                    </option>
                    <option value="Overdue">Overdue</option>
                  </select>
                </label>

                <label>
                  Closing Date
                  <input
                    type="date"
                    value={customer.closingDetails.closingDate}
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
                    value={customer.closingDetails.nextFollowUp}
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
                disabled={savingId === customer.id}
                onClick={() => handleSaveClosingDetails(customer)}
              >
                {savingId === customer.id
                  ? 'Saving...'
                  : 'Save Closing Details'}
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

export default ClosingPage
