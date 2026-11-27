import { useEffect, useRef, useState } from 'react'
import { changeLeadStatus } from '../../api/leadsService'
import './LeadStatusChange.css'

// Allowed next statuses for each current status.
const NEXT_STATUSES = {
  New: ['Contacted'],
  Contacted: ['Qualified', 'Lost'],
  Qualified: ['Won', 'Lost'],
  Won: [],
  Lost: [],
}

const FINAL_STATUSES = ['Won', 'Lost']

export default function LeadStatusChange({ lead, onStatusChanged }) {
  const [status, setStatus] = useState(lead?.status || 'New')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const toastTimer = useRef(null)

  useEffect(() => {
    setStatus(lead?.status || 'New')
    setError('')
  }, [lead?.id, lead?.status])

  useEffect(() => () => clearTimeout(toastTimer.current), [])

  const showToast = (message) => {
    setToast(message)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), 3000)
  }

  const move = async (nextStatus) => {
    if (saving) return

    if (
      FINAL_STATUSES.includes(nextStatus) &&
      !window.confirm(`Mark this lead as ${nextStatus}?`)
    ) {
      return
    }

    setSaving(true)
    setError('')

    try {
      const updated = await changeLeadStatus(lead.id, nextStatus)
      const newStatus = updated?.status || nextStatus
      setStatus(newStatus)
      if (onStatusChanged) onStatusChanged(updated)
      showToast(`Status changed to ${newStatus}`)
    } catch (err) {
      setError(err?.message || 'Could not change the status. Try again.')
    } finally {
      setSaving(false)
    }
  }

  if (!lead) return null

  const nextOptions = NEXT_STATUSES[status] || []
  const isFinal = FINAL_STATUSES.includes(status)

  return (
    <div className="lead-status-change">
      <div className="lead-status-current">
        <span className="lead-status-label">Status</span>
        <strong className="lead-status-value" data-status={status}>
          {status}
        </strong>
      </div>

      {isFinal ? (
        <span className="lead-status-final">Final status</span>
      ) : (
        <div className="lead-status-actions">
          {nextOptions.map((next) => (
            <button
              key={next}
              type="button"
              className={
                next === 'Lost' ? 'btn btn-ghost' : 'btn btn-primary'
              }
              onClick={() => move(next)}
              disabled={saving}
            >
              {saving ? 'Saving...' : `Mark as ${next}`}
            </button>
          ))}
        </div>
      )}

      {error && (
        <p role="alert" className="lead-status-error">
          {error}
        </p>
      )}

      {toast && (
        <div role="status" className="lead-status-toast">
          {toast}
        </div>
      )}
    </div>
  )
}