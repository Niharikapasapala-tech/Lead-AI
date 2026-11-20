
import { useEffect, useState } from 'react'

import { callbackCustomers as initialCallbackCustomers } from '../data/flowData'

import {
  getCallbacks,
  addCallback,
} from '../api/callbacksService'

import {
  addClosingDeal,
} from '../api/closingService'

import './CallbacksPage.css'

function CallbacksPage() {
  const [successMessage, setSuccessMessage] = useState('')
  const [customers, setCustomers] = useState(
    initialCallbackCustomers.map((customer) => ({
      ...customer,
      contacts: [...customer.contacts],
    }))
  )

  const [selectedId, setSelectedId] = useState(
    initialCallbackCustomers[0]?.id
  )

  const [showForm, setShowForm] = useState(false)
  const [contactDate, setContactDate] = useState(
    new Date().toISOString().split('T')[0]
  )

  const [description, setDescription] = useState('')
  const [newStatus, setNewStatus] = useState('Continuing')

  const [dealDetails, setDealDetails] = useState({
    product: '',
    orderSize: '',
    dealDescription: '',
    billingAmount: '',
    billingStatus: 'Pending',
    nextFollowUp: '',
  })

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function loadCallbacks() {
      try {
        setLoading(true)
        setError('')

        const updatedCustomers = await Promise.all(
          initialCallbackCustomers.map(async (customer) => {
            const savedCallbacks = await getCallbacks(customer.id)

            const savedContacts = savedCallbacks.map((callback) => ({
              id: callback.id,
              step: callback.step,
              date: callback.date,
              description: callback.description,
            }))

            const latestSavedCallback =
              savedCallbacks[savedCallbacks.length - 1]

            return {
              ...customer,
              contacts: [
                ...customer.contacts,
                ...savedContacts,
              ],
              status: latestSavedCallback
                ? latestSavedCallback.status
                : customer.status,
            }
          })
        )

        if (active) {
          setCustomers(updatedCustomers)
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Unable to load callbacks.')
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadCallbacks()

    return () => {
      active = false
    }
  }, [])

  const selectedCustomer = customers.find(
    (customer) => customer.id === selectedId
  )

  function handleDealDetailChange(event) {
    const { name, value } = event.target

    setDealDetails((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  function resetForm() {
    setDescription('')
    setContactDate(new Date().toISOString().split('T')[0])
    setNewStatus('Continuing')

    setDealDetails({
      product: '',
      orderSize: '',
      dealDescription: '',
      billingAmount: '',
      billingStatus: 'Pending',
      nextFollowUp: '',
    })

    setShowForm(false)
    setSuccessMessage('Callback added successfully!')
  }

  async function handleAddCallback(event) {
    event.preventDefault()

    if (!description.trim() || !contactDate || !selectedCustomer) {
      return
    }

    if (
      newStatus === 'Deal Completed' &&
      !dealDetails.product.trim()
    ) {
      setError('Please enter the purchased product.')
      return
    }

    try {
      setSaving(true)
      setError('')

      const nextContactNumber =
        selectedCustomer.contacts.length + 2

      const contactNames = [
        'First',
        'Second',
        'Third',
        'Fourth',
        'Fifth',
        'Sixth',
        'Seventh',
        'Eighth',
        'Ninth',
        'Tenth',
      ]

      let contactName

      if (newStatus === 'Deal Completed') {
        contactName = 'Final'
      } else if (newStatus === 'Rejected') {
        contactName = 'Closing'
      } else {
        contactName =
          contactNames[nextContactNumber - 1] ||
          `${nextContactNumber}th`
      }

      // Save completed deal to Closing first
      if (newStatus === 'Deal Completed') {
        await addClosingDeal(selectedCustomer.id, {
          name: selectedCustomer.name,
          email: selectedCustomer.email,
          phone: selectedCustomer.phone,
          product: dealDetails.product,
          orderSize: dealDetails.orderSize,
          description: dealDetails.dealDescription,
          billingAmount: dealDetails.billingAmount,
          billingStatus: dealDetails.billingStatus,
          closingDate: contactDate,
          nextFollowUp: dealDetails.nextFollowUp,
        })
      }

      // Save the conversation
      const newContact = await addCallback(selectedCustomer.id, {
        step: `${contactName} Contact`,
        date: contactDate,
        description: description.trim(),
        status: newStatus,
      })

      setCustomers((previousCustomers) =>
        previousCustomers.map((customer) =>
          customer.id === selectedId
            ? {
                ...customer,
                contacts: [
                  ...customer.contacts,
                  {
                    id: newContact.id,
                    step: newContact.step,
                    date: newContact.date,
                    description: newContact.description,
                  },
                ],
                status: newContact.status,
              }
            : customer
        )
      )

      resetForm()
    } catch (err) {
      setError(err.message || 'Unable to save callback.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <main className="callbacks-page">
        <p>Loading conversations...</p>
      </main>
    )
  }

  return (
    <div className="callbacks-page">
      <div className="callbacks-header">
        <div>
          <h1>Callbacks / Loopbacks</h1>
          <p>
            Track customer conversations and follow-up progress.
          </p>
        </div>

        <span className="callbacks-total">
          {customers.length} Customers
        </span>
      </div>
{successMessage && (
  <div className="callback-success-message">
    {successMessage}
  </div>
)}
      {error && (
        <div className="callback-error" role="alert">
          {error}
        </div>
      )}

      <div className="callbacks-container">
        <aside className="callbacks-sidebar">
          <h2>Conversations</h2>

          {customers.map((customer) => (
            <button
              key={customer.id}
              className={`callback-customer ${
                selectedId === customer.id ? 'active' : ''
              }`}
              onClick={() => {
                setSelectedId(customer.id)
                resetForm()
                setError('')
              }}
            >
              <div className="callback-avatar">
                {customer.name.charAt(0)}
              </div>

              <div className="callback-customer-info">
                <strong>{customer.name}</strong>
                <span>
                  {customer.contacts.length} conversations
                </span>
                <small>{customer.status}</small>
              </div>
            </button>
          ))}
        </aside>

        <main className="callbacks-conversation">
          {selectedCustomer ? (
            <>
              <div className="conversation-header">
                <div className="callback-avatar large">
                  {selectedCustomer.name.charAt(0)}
                </div>

                <div>
                  <h2>{selectedCustomer.name}</h2>
                  <p>{selectedCustomer.phone}</p>
                </div>

                <span className="conversation-status">
                  {selectedCustomer.status}
                </span>
              </div>

              <div className="conversation-summary">
                <div>
                  <strong>
                    {selectedCustomer.contacts.length}
                  </strong>
                  <span>Total Contacts</span>
                </div>

                <div>
                  <strong>
                    {selectedCustomer.contacts.length}
                  </strong>
                  <span>Recorded Conversations</span>
                </div>
              </div>

              <div className="callback-history-heading">
                <h3>Conversation History</h3>

                <button
                  type="button"
                  className="add-callback-button"
                  disabled={selectedCustomer.status !== 'Continuing'}
                  onClick={() => setShowForm(!showForm)}
                >
                  {showForm ? 'Cancel' : '+ Add Callback'}
                </button>
              </div>

              {showForm && (
                <form
                  className="callback-form"
                  onSubmit={handleAddCallback}
                >
                  <h3>Add New Conversation</h3>

                  <label>Customer Name</label>
                  <input
                    type="text"
                    value={selectedCustomer.name}
                    disabled
                  />

                  <label>Contact Date</label>
                  <input
                    type="date"
                    value={contactDate}
                    onChange={(event) =>
                      setContactDate(event.target.value)
                    }
                    required
                  />

                  <label>Conversation Description</label>
                  <textarea
                    value={description}
                    onChange={(event) =>
                      setDescription(event.target.value)
                    }
                    placeholder="Enter conversation details..."
                    rows="4"
                    required
                  />

                  <label>Customer Status</label>
                  <select
                    value={newStatus}
                    onChange={(event) =>
                      setNewStatus(event.target.value)
                    }
                  >
                    <option value="Continuing">Continuing</option>
                    <option value="Deal Completed">Deal Completed</option>
                    <option value="Rejected">Rejected</option>
                  </select>

                  {newStatus === 'Deal Completed' && (
                    <div className="deal-details-form">
                      <h3>Closing Details</h3>

                      <label>Product</label>
                      <input
                        type="text"
                        name="product"
                        value={dealDetails.product}
                        onChange={handleDealDetailChange}
                        placeholder="Enter purchased product"
                        required
                      />

                      <label>Order Size / Quantity</label>
                      <input
                        type="text"
                        name="orderSize"
                        value={dealDetails.orderSize}
                        onChange={handleDealDetailChange}
                        placeholder="Example: 12 Units"
                      />

                      <label>Deal Description</label>
                      <textarea
                        name="dealDescription"
                        value={dealDetails.dealDescription}
                        onChange={handleDealDetailChange}
                        placeholder="Describe the completed deal..."
                        rows="3"
                      />

                      <label>Billing Amount</label>
                      <input
                        type="number"
                        min="0"
                        name="billingAmount"
                        value={dealDetails.billingAmount}
                        onChange={handleDealDetailChange}
                        placeholder="Enter amount"
                      />

                      <label>Billing Status</label>
                      <select
                        name="billingStatus"
                        value={dealDetails.billingStatus}
                        onChange={handleDealDetailChange}
                      >
                        <option value="Pending">Pending</option>
                        <option value="Paid">Paid</option>
                        <option value="Partially Paid">Partially Paid</option>
                      </select>

                      <label>Next Follow-up Date</label>
                      <input
                        type="date"
                        name="nextFollowUp"
                        value={dealDetails.nextFollowUp}
                        onChange={handleDealDetailChange}
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    className="save-callback-button"
                    disabled={saving}
                  >
                    {saving ? 'Saving...' : 'Save Callback'}
                  </button>
                </form>
              )}

              <div className="conversation-timeline">
                {selectedCustomer.contacts.map((contact, index) => (
                  <article
                    className="conversation-item"
                    key={
                      contact.id ||
                      `${selectedCustomer.id}-${index}`
                    }
                  >
                    <div className="timeline-number">
                      {index + 1}
                    </div>

                    <div className="conversation-message">
                      <div className="message-heading">
                        <strong>{contact.step}</strong>
                        <time>{contact.date}</time>
                      </div>

                      <p>{contact.description}</p>
                    </div>
                  </article>
                ))}
              </div>
            </>
          ) : (
            <p>Select a customer to view their conversation history.</p>
          )}
        </main>
      </div>
    </div>
  )
}

export default CallbacksPage
