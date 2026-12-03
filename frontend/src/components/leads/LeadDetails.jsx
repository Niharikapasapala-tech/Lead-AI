
import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'

import {
  getLead,
  updateLead,
  deleteLead,
} from '../../api/leadsService.js'

import LeadForm from './LeadForm.jsx'
import LeadActivity from './LeadActivity.jsx'
import LeadStatusChange from './LeadStatusChange.jsx'
import ContactButtons from '../ContactButtons.jsx'
import LoadingSpinner from '../LoadingSpinner.jsx'

import './LeadDetails.css'

function displayValue(value) {
  if (value === null || value === undefined || value === '') {
    return 'Not provided'
  }

  if (Array.isArray(value)) {
    return value.length ? value.join(', ') : 'Not provided'
  }

  return String(value)
}

function formatDate(value) {
  if (!value) return 'Not provided'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'Not provided'
  }

  return date.toLocaleString()
}

function toLocalDateTime(value) {
  if (!value) return ''

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return ''
  }

  const offset = date.getTimezoneOffset() * 60000

  return new Date(date.getTime() - offset)
    .toISOString()
    .slice(0, 16)
}

function normalizeValue(key, value) {
  if (key === 'budget') {
    if (value === '' || value === null || value === undefined) {
      return null
    }

    const number = Number(value)
    return Number.isNaN(number) ? value : number
  }

  if (key === 'tags') {
    if (Array.isArray(value)) {
      return value.map((tag) => String(tag).trim()).filter(Boolean)
    }

    if (typeof value === 'string') {
      return value
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean)
    }

    return []
  }

  if (key === 'followUpAt' || key === 'follow_up_at') {
    return toLocalDateTime(value)
  }

  return value ?? ''
}

function DetailField({ label, value, wide = false }) {
  return (
    <div
      className={`lead-detail-field ${wide ? 'lead-details-wide' : ''}`}
    >
      <dt>{label}</dt>
      <dd>{displayValue(value)}</dd>
    </div>
  )
}

function getErrorMessage(error) {
  return (
    error?.response?.data?.detail ||
    error?.response?.data?.message ||
    error?.message ||
    'Something went wrong. Please try again.'
  )
}

export default function LeadDetails() {
  const { leadId } = useParams()
  const navigate = useNavigate()

  const [lead, setLead] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [toast, setToast] = useState('')

  const loadLead = useCallback(async () => {
    // Do not fetch when this component has no lead ID.
    if (!leadId) {
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    try {
      const response = await getLead(leadId)
      const leadData = response?.data ?? response

      if (!leadData || !leadData.id) {
        setLead(null)
        setError('Lead not found.')
        return
      }

      setLead(leadData)
    } catch (err) {
      setLead(null)

      if (err?.response?.status === 404 || err?.status === 404) {
        setError('This lead could not be found. It may have been deleted.')
      } else {
        setError(getErrorMessage(err))
      }
    } finally {
      setLoading(false)
    }
  }, [leadId])

  useEffect(() => {
    if (leadId) {
      loadLead()
    } else {
      setLoading(false)
    }
  }, [leadId, loadLead])

  const showToast = (message) => {
    setToast(message)
  }

  useEffect(() => {
    if (!toast) return undefined

    const timer = window.setTimeout(() => {
      setToast('')
    }, 3000)

    return () => window.clearTimeout(timer)
  }, [toast])

  const handleSave = async (values) => {
    const changedFields = {}

    Object.keys(values).forEach((key) => {
      const oldValue = normalizeValue(key, lead[key])
      const newValue = normalizeValue(key, values[key])

      if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
        changedFields[key] = values[key]
      }
    })

    if (Object.keys(changedFields).length === 0) {
      setEditing(false)
      showToast('No changes were made.')
      return
    }

    try {
      const response = await updateLead(lead.id, changedFields)
      const updatedLead = response?.data ?? response

      setLead((currentLead) => ({
        ...currentLead,
        ...changedFields,
        ...(updatedLead && typeof updatedLead === 'object'
          ? updatedLead
          : {}),
      }))

      setEditing(false)
      showToast('Lead updated successfully.')
    } catch (err) {
      showToast(getErrorMessage(err))
      throw err
    }
  }

  const handleStatusChanged = (updatedLead) => {
    if (updatedLead && typeof updatedLead === 'object') {
      setLead((currentLead) => ({
        ...currentLead,
        ...updatedLead,
      }))
    } else {
      loadLead()
    }
  }

  const handleDelete = async () => {
    if (!lead?.id || deleting) return

    setDeleting(true)

    try {
      await deleteLead(lead.id)

      navigate('/app/leads', {
        replace: true,
        state: {
          toast: 'Lead deleted successfully.',
        },
      })
    } catch (err) {
      showToast(getErrorMessage(err))
      setConfirmingDelete(false)
    } finally {
      setDeleting(false)
    }
  }

  // This component is also present in the old Leads page flow.
  // Do not display a missing-ID error there.
  if (!leadId) {
    return null
  }

  if (loading) {
    return <LoadingSpinner />
  }

  if (error || !lead) {
    return (
      <div className="lead-details-page">
        <div className="lead-details-error">
          <h2>Unable to load lead</h2>
          <p>{error || 'Lead not found.'}</p>

          <div className="lead-details-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => navigate('/app/leads')}
            >
              Back to Leads
            </button>

            <button
              type="button"
              className="btn btn-primary"
              onClick={loadLead}
            >
              Try Again
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (editing) {
    return (
      <div className="lead-details-page">
        <div className="lead-details-heading">
          <div>
            <h1>Edit Lead</h1>
            <p>Update the lead information.</p>
          </div>
        </div>

        <LeadForm
          lead={lead}
          onSave={handleSave}
          onCancel={() => setEditing(false)}
        />
      </div>
    )
  }

  return (
    <div className="lead-details-page">
      <div className="lead-details-heading">
        <div>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => navigate('/app/leads')}
          >
            ← Back to Leads
          </button>

          <h1>{displayValue(lead.name)}</h1>
          <p>Lead details and contact information</p>
        </div>

        <div className="lead-details-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setEditing(true)}
          >
            Edit Lead
          </button>

          <button
            type="button"
            className="lead-details-delete"
            onClick={() => setConfirmingDelete(true)}
          >
            Delete Lead
          </button>
        </div>
      </div>

      <section className="lead-details-card">
        <h2>Contact Information</h2>

        <dl className="lead-details-grid">
          <DetailField label="Name" value={lead.name} />
          <DetailField label="Email" value={lead.email} />
          <DetailField label="Phone" value={lead.phone} />
          <DetailField label="Company" value={lead.company} />
          <DetailField label="City" value={lead.city} />
          <DetailField label="Source" value={lead.source} />
        </dl>

        <ContactButtons
          phone={lead.phone || ''}
          email={lead.email || ''}
        />
      </section>

      <section className="lead-details-card">
        <h2>Lead Status</h2>

        <LeadStatusChange
          lead={lead}
          onStatusChanged={handleStatusChanged}
        />
      </section>

      <section className="lead-details-card">
        <h2>Lead Information</h2>

        <dl className="lead-details-grid">
          <DetailField label="Budget" value={lead.budget} />
          <DetailField label="Score" value={lead.score} />
          <DetailField label="Category" value={lead.category} />
          <DetailField label="Tags" value={lead.tags} />

          <DetailField
            label="Follow-up"
            value={formatDate(lead.followUpAt || lead.follow_up_at)}
          />

          <DetailField
            label="Created At"
            value={formatDate(lead.createdAt || lead.created_at)}
          />

          <DetailField
            label="Updated At"
            value={formatDate(lead.updatedAt || lead.updated_at)}
          />

          <DetailField
            label="Notes"
            value={lead.notes}
            wide
          />
        </dl>
      </section>
      <section className="lead-details-card">
        <LeadActivity leadId={leadId} />
      </section>
      {toast && (
        <div className="lead-details-toast" role="status">
          <span>{toast}</span>

          <button
            type="button"
            onClick={() => setToast('')}
            aria-label="Close notification"
          >
            ×
          </button>
        </div>
      )}

      {confirmingDelete && (
        <div className="lead-details-overlay">
          <div
            className="lead-details-confirm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-lead-title"
          >
            <h2 id="delete-lead-title">Delete Lead?</h2>

            <p>
              Are you sure you want to delete{' '}
              <strong>{displayValue(lead.name)}</strong>?
              This action cannot be undone.
            </p>

            <div className="lead-details-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setConfirmingDelete(false)}
                disabled={deleting}
              >
                Cancel
              </button>

              <button
                type="button"
                className="lead-details-delete"
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
