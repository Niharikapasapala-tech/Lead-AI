
import { useEffect, useState } from 'react'
import { listLeads } from '../api/leadsService.js'
import {
  getCallbacks,
  addCallback,
} from '../api/callbacksService.js'
import './CallbacksPage.css'

const CONTACT_STORAGE_KEY = 'lead-pilot-contact-v1'

function readContactStorage() {
  try {
    return JSON.parse(
      localStorage.getItem(CONTACT_STORAGE_KEY) || '{}'
    )
  } catch {
    return {}
  }
}

function CallbacksPage() {
  const [customers, setCustomers] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [contactDate, setContactDate] = useState(
    new Date().toISOString().split('T')[0]
  )
  const [description, setDescription] = useState('')
  const [newStatus, setNewStatus] = useState('Continuing')
  const [saving, setSaving] = useState(false)

  async function loadCustomers() {
    try {
      setLoading(true)
      setError('')

      const result = await listLeads()
      const leads = result.items || []
      const contactData = readContactStorage()

      const eligibleLeads = leads.filter((lead) => {
        const contact = contactData[String(lead.id)]
        return Boolean(contact?.completedAt)
      })

      const eligibleCustomers = await Promise.all(
        eligibleLeads.map(async (lead) => {
          const records = await getCallbacks(lead.id)

          const latestRecord = records[records.length - 1]

          return {
            id: String(lead.id),
            leadId: String(lead.id),
            name: lead.name,
            email: lead.email,
            phone: lead.phone,
            company: lead.company || '',
            status: latestRecord?.status || 'Continuing',
            contacts: records,
          }
        })
      )

      setCustomers(eligibleCustomers)

      setSelectedId((currentId) => {
        if (
          currentId &&
          eligibleCustomers.some((customer) => customer.id === currentId)
        ) {
          return currentId
        }

        return eligibleCustomers[0]?.id || null
      })
    } catch (err) {
      setError(err.message || 'Unable to load callback customers.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCustomers()
  }, [])

  const selectedCustomer = customers.find(
    (customer) => customer.id === selectedId
  )

  async function handleAddCallback(event) {
    event.preventDefault()

    if (
      !description.trim() ||
      !contactDate ||
      !selectedCustomer ||
      selectedCustomer.status !== 'Continuing'
    ) {
      return
    }

    const nextContactNumber = selectedCustomer.contacts.length + 1

    const contactNames = [
      'First', 'Second', 'Third', 'Fourth',
      'Fifth', 'Sixth', 'Seventh', 'Eighth',
      'Ninth', 'Tenth',
    ]

    const contactName =
      contactNames[nextContactNumber - 1] ||
      `${nextContactNumber}th`

    try {
      setSaving(true)
      setError('')

      await addCallback(selectedCustomer.leadId, {
        step: `${contactName} Contact`,
        date: contactDate,
        description: description.trim(),
        status: newStatus,
      })

      await loadCustomers()

      setDescription('')
      setContactDate(new Date().toISOString().split('T')[0])
      setNewStatus('Continuing')
      setShowForm(false)
    } catch (err) {
      setError(err.message || 'Unable to save the callback.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="callbacks-page">
        Loading callback customers...
      </div>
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

      {error && (
        <p role="alert" className="callback-error">
          {error}
        </p>
      )}

      <div className="callbacks-container">
        <aside className="callbacks-sidebar">
          <h2>Conversations</h2>

          {customers.length === 0 && (
            <p>
              No customers have completed the Contact stage yet.
            </p>
          )}

          {customers.map((customer) => (
            <button
              type="button"
              key={customer.id}
              className={`callback-customer ${
                selectedId === customer.id ? 'active' : ''
              }`}
              onClick={() => {
                setSelectedId(customer.id)
                setShowForm(false)
              }}
            >
              <div className="callback-avatar">
                {customer.name?.charAt(0) || '?'}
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
                  {selectedCustomer.name?.charAt(0) || '?'}
                </div>

                <div>
                  <h2>{selectedCustomer.name}</h2>
                  <p>{selectedCustomer.phone}</p>
                  <p>{selectedCustomer.email}</p>
                  <small>
                    Lead ID: {selectedCustomer.leadId}
                  </small>
                </div>

                <span
                  className={`conversation-status ${
                    selectedCustomer.status === 'Continuing'
                      ? 'ongoing'
                      : 'completed'
                  }`}
                >
                  {selectedCustomer.status}
                </span>
              </div>

              <div className="conversation-summary">
                <div>
                  <strong>{selectedCustomer.contacts.length}</strong>
                  <span>Total Contacts</span>
                </div>

                <div>
                  <strong>{selectedCustomer.contacts.length}</strong>
                  <span>Recorded Conversations</span>
                </div>
              </div>

              <div className="callback-history-heading">
                <h3>Conversation History</h3>

                {selectedCustomer.status === 'Continuing' && (
                  <button
                    type="button"
                    className="add-callback-button"
                    onClick={() => setShowForm(!showForm)}
                  >
                    {showForm ? 'Cancel' : '+ Add Callback'}
                  </button>
                )}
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
                    value={selectedCustomer.name || ''}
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
                    placeholder="Enter what happened during this conversation..."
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
                    <option value="Deal Completed">
                      Deal Completed
                    </option>
                    <option value="Rejected">Rejected</option>
                  </select>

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
                    key={contact.id}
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
            <p>
              Select a customer to view their conversation history.
            </p>
          )}
        </main>
      </div>
    </div>
  )
}

export default CallbacksPage
