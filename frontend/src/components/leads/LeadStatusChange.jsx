
import { useEffect, useRef, useState } from 'react'
import { changeLeadStatus } from '../../api/leadsService.js'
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

function getErrorMessage(error) {
  return (
    error?.response?.data?.detail ||
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.message ||
    'Could not change the status. Please try again.'
  )
}

export default function LeadStatusChange({ lead, onStatusChanged }) {
  const [status, setStatus] = useState(lead?.status || 'New')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')

  const toastTimer = useRef(null)

  // Keep the displayed status synchronized with the selected lead.
  useEffect(() => {
    setStatus(lead?.status || 'New')
    setError('')
    setToast('')
  }, [lead?.id, lead?.status])

  // Clear the toast timer when the component unmounts.
  useEffect(() => {
    return () => {
      if (toastTimer.current) {
        clearTimeout(toastTimer.current)
      }
    }
  }, [])

  const showToast = (message) => {
    setToast(message)

    if (toastTimer.current) {
      clearTimeout(toastTimer.current)
    }

    toastTimer.current = setTimeout(() => {
      setToast('')
      toastTimer.current = null
    }, 3000)
  }

  const move = async (nextStatus) => {
    if (!lead?.id || saving) return

    // Only allow valid status transitions.
    if (!NEXT_STATUSES[status]?.includes(nextStatus)) {
      setError('This status change is not allowed.')
      return
    }

    // Confirm final status changes.
    if (
      FINAL_STATUSES.includes(nextStatus) &&
      !window.confirm(`Are you sure you want to mark this lead as ${nextStatus}?`)
    ) {
      return
    }

    setSaving(true)
    setError('')

    try {
      const updatedLead = await changeLeadStatus(
        lead.id,
        nextStatus
      )

      const finalStatus = updatedLead?.status || nextStatus

      setStatus(finalStatus)

      if (typeof onStatusChanged === 'function') {
        onStatusChanged({
          ...lead,
          ...updatedLead,
          status: finalStatus,
        })
      }

      showToast(`Status changed to ${finalStatus}.`)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  if (!lead) {
    return null
  }

  const nextOptions = NEXT_STATUSES[status] || []
  const isFinal = FINAL_STATUSES.includes(status)

  return (
    <div className="lead-status-change">
      <div className="lead-status-current">
        <span className="lead-status-label">Status</span>

        <strong
          className="lead-status-value"
          data-status={status}
        >
          {status}
        </strong>
      </div>

      {isFinal ? (
        <span className="lead-status-final">
          Final status
        </span>
      ) : (
        <div className="lead-status-actions">
          {nextOptions.map((nextStatus) => (
            <button
              key={nextStatus}
              type="button"
              className={
                nextStatus === 'Lost'
                  ? 'btn btn-ghost'
                  : 'btn btn-primary'
              }
              onClick={() => move(nextStatus)}
              disabled={saving}
            >
              {saving
                ? 'Saving...'
                : `Mark as ${nextStatus}`}
            </button>
          ))}
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="lead-status-error"
        >
          {error}
        </p>
      )}

      {toast && (
        <div
          role="status"
          className="lead-status-toast"
        >
          {toast}
        </div>
      )}
    </div>
  )
}
