
import { useNavigate } from 'react-router-dom'

function dateLabel(value) {
  if (!value) return 'Not scheduled'

  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? 'Not scheduled'
    : date.toLocaleString([], {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
}

export default function LeadTable({
  leads,
  onEdit,
  onDelete,
  onComplete,
  onValidate,
}) {
  const navigate = useNavigate()

  const openLeadDetails = (lead) => {
    navigate(`/app/leads/${encodeURIComponent(lead.id)}`)
  }

  if (!leads.length) {
    return (
      <div className="leads-empty">
        <span>◎</span>
        <h3>No leads found</h3>
        <p>Try another search or add your first lead.</p>
      </div>
    )
  }

  return (
    <div className="leads-table-scroll">
      <table className="leads-table">
        <thead>
          <tr>
            <th>Lead</th>
            <th>Company</th>
            <th>Status</th>
            <th>Source</th>
            <th>Follow-up</th>
            <th>Actions</th>
          </tr>
        </thead>

        <tbody>
          {leads.map((lead) => (
            <tr key={lead.id}>
              <td>
                <button
                  className="lead-name"
                  type="button"
                  onClick={() => openLeadDetails(lead)}
                >
                  {lead.name}
                </button>

                <span className="lead-subtext">
                  {lead.email}
                </span>

                {lead.phone && (
                  <span className="lead-subtext">
                    {lead.phone}
                  </span>
                )}
              </td>

              <td>{lead.company || '—'}</td>

              <td>
                <span
                  className={`lead-pill lead-${String(
                    lead.status
                  ).toLowerCase()}`}
                >
                  {lead.status}
                </span>
              </td>

              <td>{lead.source || '—'}</td>

              <td>
                <span className="lead-followup-value">
                  {dateLabel(lead.followUpAt)}
                </span>

                {lead.followUpAt &&
                  (lead.followUpDone ? (
                    <span className="lead-completed">
                      Completed
                    </span>
                  ) : (
                    <button
                      className="lead-inline-action"
                      type="button"
                      onClick={() => onComplete(lead)}
                    >
                      Mark done
                    </button>
                  ))}
              </td>

              <td>
                <div className="lead-actions">
                  <button
                    type="button"
                    onClick={() => openLeadDetails(lead)}
                  >
                    View
                  </button>

                  <button
                    type="button"
                    onClick={() => onValidate(lead)}
                  >
                    Start Validation
                  </button>

                  <button
                    type="button"
                    onClick={() => onEdit(lead)}
                  >
                    Edit
                  </button>

                  <button
                    className="lead-delete-action"
                    type="button"
                    onClick={() => onDelete(lead)}
                  >
                    Delete
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
