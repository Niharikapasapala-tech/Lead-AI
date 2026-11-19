
import { closingCustomers } from '../data/flowData'
import './ClosingPage.css'

function ClosingPage() {
  return (
    <div className="closing-page">
      <div className="closing-header">
        <div>
          <h1>Closing</h1>
          <p>Successfully completed customer deals.</p>
        </div>

        <span className="closing-count">
            {closingCustomers.length} Completed {closingCustomers.length === 1 ? 'Deal' : 'Deals'}
        </span>
      </div>

      <div className="closing-grid">
        {closingCustomers.map((customer) => (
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
            </div>

            <div className="closing-followup">
              <span>Next Follow-up Date</span>
              <strong>{customer.nextFollowUp}</strong>
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}

export default ClosingPage
