
import { useState } from 'react'
import { callbackCustomers as initialCallbackCustomers } from '../data/flowData'
import './CallbacksPage.css'

function CallbacksPage() {
  const [customers, setCustomers] = useState(
    initialCallbackCustomers.map((customer) => ({
      ...customer,
      contacts: [...customer.contacts]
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

  const selectedCustomer = customers.find(
    (customer) => customer.id === selectedId
  )

  function handleAddCallback(event) {
    event.preventDefault()

    if (!description.trim() || !contactDate || !selectedCustomer) {
      return
    }

    const nextContactNumber = selectedCustomer.contacts.length + 2

    const contactNames = [
      'First', 'Second', 'Third', 'Fourth',
      'Fifth', 'Sixth', 'Seventh', 'Eighth',
      'Ninth', 'Tenth'
    ]

    const contactName =
      contactNames[nextContactNumber - 1] ||
      `${nextContactNumber}th`

    const newContact = {
      step: `${contactName} Contact`,
      date: contactDate,
      description: description.trim()
    }

    setCustomers((previousCustomers) =>
      previousCustomers.map((customer) =>
        customer.id === selectedId
          ? {
              ...customer,
              contacts: [...customer.contacts, newContact],
              status: newStatus
            }
          : customer
      )
    )

    setDescription('')
    setContactDate(new Date().toISOString().split('T')[0])
    setNewStatus('Continuing')
    setShowForm(false)
  }

  return (
    <div className="callbacks-page">
      <div className="callbacks-header">
        <div>
          <h1>Callbacks / Loopbacks</h1>
          <p>Track customer conversations and follow-up progress.</p>
        </div>

        <span className="callbacks-total">
          {customers.length} Customers
        </span>
      </div>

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
                setShowForm(false)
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

                <button
                  type="button"
                  className="add-callback-button"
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
                    <option value="Deal Completed">Deal Completed</option>
                    <option value="Rejected">Rejected</option>
                  </select>

                  <button
                    type="submit"
                    className="save-callback-button"
                  >
                    Save Callback
                  </button>
                </form>
              )}

              <div className="conversation-timeline">
                {selectedCustomer.contacts.map((contact, index) => (
                  <article
                    className="conversation-item"
                    key={`${selectedCustomer.id}-${index}`}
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
