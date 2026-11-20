
import { useEffect, useState } from 'react'
import { closingCustomers as initialClosingCustomers } from '../data/flowData'
import { getClosingDeals } from '../api/closingService'
import './ClosingPage.css'

function ClosingPage() {
  const [customers, setCustomers] = useState(initialClosingCustomers)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function loadClosingDeals() {
      try {
        setLoading(true)
        setError('')

        const savedDeals = await getClosingDeals()

        // Keep existing demo deals and add saved deals without duplicates
        const mergedDeals = [...initialClosingCustomers]

        savedDeals.forEach((deal) => {
          const alreadyExists = mergedDeals.some(
            (customer) =>
              String(customer.id) === String(deal.id) ||
              (
                deal.lead_id &&
                String(customer.lead_id) === String(deal.lead_id)
              )
          )

          if (!alreadyExists) {
            mergedDeals.push(deal)
          }
        })

        if (active) {
          setCustomers(mergedDeals)
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Unable to load closing deals.')
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadClosingDeals()

    return () => {
      active = false
    }
  }, [])

  if (loading) {
    return (
      <div className="closing-page">
        <p>Loading completed deals...</p>
      </div>
    )
  }

  return (
    <div className="closing-page">
      <div className="closing-header">
        <div>
          <h1>Closing</h1>
          <p>Successfully completed customer deals.</p>
        </div>

        <span className="closing-count">
          {customers.length} Completed{' '}
          {customers.length === 1 ? 'Deal' : 'Deals'}
        </span>
      </div>

      {error && (
        <p className="closing-error" role="alert">
          {error}
        </p>
      )}

      <div className="closing-grid">
        {customers.map((customer) => (
          <article className="closing-card" key={customer.id}>
            <div className="closing-card-header">
              <div className="closing-avatar">
                {customer.name.charAt(0)}
              </div>

              <div>
                <h2>{customer.name}</h2>
                <span>{customer.status}</span>
              </div>
            </div>

            <div className="closing-details">
              <p><strong>Email:</strong> {customer.email}</p>
              <p><strong>Phone:</strong> {customer.phone}</p>
              <p><strong>Product:</strong> {customer.product}</p>
              <p><strong>Order Size:</strong> {customer.orderSize}</p>
              <p><strong>Description:</strong> {customer.description}</p>
              <p><strong>Closing Date:</strong> {customer.closingDate}</p>

              {customer.billingAmount && (
                <p>
                  <strong>Billing Amount:</strong> {customer.billingAmount}
                </p>
              )}

              {customer.billingStatus && (
                <p>
                  <strong>Billing Status:</strong> {customer.billingStatus}
                </p>
              )}
            </div>

            <div className="closing-followup">
              <span>Next Follow-up Date</span>
              <strong>{customer.nextFollowUp || 'Not scheduled'}</strong>
            </div>
          </article>
        ))}
      </div>

      {customers.length === 0 && (
        <p>No completed deals available yet.</p>
      )}
    </div>
  )
}

export default ClosingPage
