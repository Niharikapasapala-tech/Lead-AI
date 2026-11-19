
import { useState } from 'react'
import { callbackCustomers } from '../data/flowData'
import './CallbacksPage.css'

function CallbacksPage() {
  const [selectedId, setSelectedId] = useState(
    callbackCustomers[0]?.id
  )

  const selectedCustomer = callbackCustomers.find(
    (customer) => customer.id === selectedId
  )

  return (
    <div className="callbacks-page">
      <div className="callbacks-header">
        <div>
          <h1>Callbacks / Loopbacks</h1>
          <p>Track customer conversations and follow-up progress.</p>
        </div>
        <span className="callbacks-total">
          {callbackCustomers.length} Customers
        </span>
      </div>

      <div className="callbacks-container">
        <aside className="callbacks-sidebar">
          <h2>Conversations</h2>

          {callbackCustomers.map((customer) => (
            <button
              key={customer.id}
              className={`callback-customer ${
                selectedId === customer.id ? 'active' : ''
              }`}
              onClick={() => setSelectedId(customer.id)}
            >
              <div className="callback-avatar">
                {customer.name.charAt(0)}
              </div>

              <div className="callback-customer-info">
                <strong>{customer.name}</strong>
                <span>{customer.contacts.length} conversations</span>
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
                <span className={`conversation-status ${
                  selectedCustomer.status === 'Continuing'
                    ? 'ongoing'
                    : 'completed'
                }`}>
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

              <h3>Conversation History</h3>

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
