import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toApiError } from '../api/apiErrors.js'
import {
  addCallback,
  deleteCallback,
  getCallbacks,
  transferCallback,
  updateCallback,
} from '../api/callbacksService.js'
import { listLeads } from '../api/leadsService.js'
import MoveToClosingDialog from '../components/callbacks/MoveToClosingDialog.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import LoadingSpinner from '../components/LoadingSpinner.jsx'
import Toast from '../components/Toast.jsx'
import './CallbacksPage.css'

const CALLBACK_STATUSES = [
  'Scheduled',
  'Continuing',
  'Completed',
  'Not Interested',
]

const API_FIELD_NAMES = {
  callback_date: 'date',
  callback_time: 'time',
  callback_reason: 'reason',
  callback_status: 'status',
}

const CALLBACK_FORM_FIELDS = new Set([
  'date',
  'time',
  'reason',
  'description',
  'status',
])

function describeFieldError(error) {
  if (Array.isArray(error)) {
    return error.map(describeFieldError).filter(Boolean).join(' ')
  }

  if (typeof error === 'string') {
    return error
  }

  if (error && typeof error === 'object') {
    return Object.values(error).map(describeFieldError).filter(Boolean).join(' ')
  }

  return ''
}

function mapFieldErrors(fields) {
  return Object.entries(fields).reduce((errors, [field, value]) => {
    const formField = API_FIELD_NAMES[field] || field
    if (CALLBACK_FORM_FIELDS.has(formField)) {
      errors[formField] = describeFieldError(value)
    }
    return errors
  }, {})
}

function getNonFieldErrorMessage(fields, apiError) {
  const otherErrors = Object.entries(fields)
    .filter(([field]) => !CALLBACK_FORM_FIELDS.has(API_FIELD_NAMES[field] || field))
    .map(([, value]) => describeFieldError(value))
    .filter(Boolean)

  if (apiError.message !== 'Something went wrong') {
    otherErrors.push(apiError.message)
  }

  return otherErrors.join(' ')
}

// The message shown in the Move to Closing dialog when the server refuses.
function toMoveError(error) {
  const apiError = toApiError(error)
  const fields = apiError.fields || {}
  const productError = describeFieldError(fields.product)
  const message =
    productError ||
    describeFieldError(fields.detail) ||
    (apiError.message !== 'Something went wrong'
      ? apiError.message
      : 'Unable to move to Closing.')

  const moveError = new Error(message)
  moveError.fields = { product: productError }
  return moveError
}

// "2026-12-03T05:00:00Z" -> "03 Dec 2026"
function formatTransferDate(value) {
  const date = new Date(value)
  if (!value || Number.isNaN(date.getTime())) return ''

  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function today() {
  const date = new Date()
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function CallbacksPage() {
  const navigate = useNavigate()
  const [customers, setCustomers] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [toastMessage, setToastMessage] = useState('')
  const [toastVariant, setToastVariant] = useState('success')

  const [showForm, setShowForm] = useState(false)
  const [contactDate, setContactDate] = useState(today)
  const [contactTime, setContactTime] = useState('10:00')
  const [reason, setReason] = useState('')
  const [description, setDescription] = useState('')
  const [newStatus, setNewStatus] = useState('Scheduled')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [editingCallbackId, setEditingCallbackId] = useState(null)
  const [showMoveDialog, setShowMoveDialog] = useState(false)

  const loadCustomers = useCallback(async () => {
    try {
      setLoading(true)
      setErrorMessage('')

      const result = await listLeads()
      const leads = result.items || []
      const leadCustomers = await Promise.all(
        leads.map(async (lead) => {
          const leadId = String(lead.id || lead.lead_code)
          const contacts = await getCallbacks(leadId)

          return {
            id: leadId,
            leadId,
            name: lead.name,
            email: lead.email,
            phone: lead.phone || lead.phone_number,
            company: lead.company || lead.company_name || '',
            status: contacts[contacts.length - 1]?.status || 'Scheduled',
            contacts,
          }
        })
      )

      setCustomers(leadCustomers)
      setSelectedId((currentId) => (
        currentId && leadCustomers.some((customer) => customer.id === currentId)
          ? currentId
          : leadCustomers[0]?.id || null
      ))
    } catch (error) {
      setErrorMessage(toApiError(error).message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadCustomers()
  }, [loadCustomers])

  useEffect(() => {
    if (!toastMessage) return undefined

    const timer = setTimeout(() => setToastMessage(''), 3000)
    return () => clearTimeout(timer)
  }, [toastMessage])

  const selectedCustomer = customers.find(
    (customer) => customer.id === selectedId
  )

  // The latest callback is the one that can be moved to Closing, once.
  const latestCallback =
    selectedCustomer?.contacts[selectedCustomer.contacts.length - 1] || null
  const transferredCallback =
    selectedCustomer?.contacts.find((contact) => contact.transferredToClosing) ||
    null
  const canMoveToClosing = Boolean(latestCallback) && !transferredCallback

  function resetForm() {
    setContactDate(today())
    setContactTime('10:00')
    setReason('')
    setDescription('')
    setNewStatus('Scheduled')
    setFieldErrors({})
  }

  function showToast(message, variant = 'success') {
    setToastVariant(variant)
    setToastMessage(message)
  }

  function clearFieldError(field) {
    setFieldErrors((currentErrors) => {
      if (!currentErrors[field]) return currentErrors

      const nextErrors = { ...currentErrors }
      delete nextErrors[field]
      return nextErrors
    })
  }

  function closeForm() {
    setShowForm(false)
    setEditingCallbackId(null)
    resetForm()
  }

  function handleEditCallback(callback) {
    setEditingCallbackId(callback.id)
    setContactDate(callback.date || '')
    setContactTime(callback.time ? callback.time.slice(0, 5) : '')
    setReason(callback.reason || '')
    setDescription(callback.description || '')
    setNewStatus(callback.status || 'Scheduled')
    setFieldErrors({})
    setErrorMessage('')
    setShowForm(true)
  }

  async function handleSaveCallback(event) {
    event.preventDefault()
    if (!selectedCustomer || saving) return

    const validationErrors = {}
    if (!reason.trim()) {
      validationErrors.reason = 'This field is required.'
    }
    if (!contactDate) {
      validationErrors.date = 'This field is required.'
    }
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors)
      return
    }

    setSaving(true)
    setErrorMessage('')
    setFieldErrors({})

    try {
      const callbackData = {
        date: contactDate,
        time: contactTime,
        reason,
        description: description.trim(),
        status: newStatus,
      }

      if (editingCallbackId !== null) {
        const updatedCallback = await updateCallback(
          editingCallbackId,
          callbackData
        )

        setCustomers((currentCustomers) => currentCustomers.map((customer) => {
          if (customer.id !== selectedCustomer.id) return customer

          const contacts = customer.contacts.map((contact) => (
            String(contact.id) === String(updatedCallback.id)
              ? updatedCallback
              : contact
          ))

          return {
            ...customer,
            contacts,
            status: contacts[contacts.length - 1]?.status || 'Scheduled',
          }
        }))
        showToast('Callback updated successfully.')
      } else {
        await addCallback(selectedCustomer.leadId, callbackData)
        showToast('Callback saved successfully.')
      }

      const shouldReload = editingCallbackId === null
      closeForm()
      if (shouldReload) await loadCustomers()
    } catch (error) {
      const apiError = toApiError(error)
      const validationErrors = apiError.status === 400
        ? mapFieldErrors(apiError.fields)
        : {}
      setFieldErrors(validationErrors)

      const nonFieldError = apiError.status === 400
        ? getNonFieldErrorMessage(apiError.fields, apiError)
        : apiError.message
      if (nonFieldError || Object.keys(validationErrors).length === 0) {
        showToast(nonFieldError || apiError.message, 'error')
      }
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteCallback(callback) {
    if (
      deletingId !== null ||
      !window.confirm('Delete this callback?')
    ) {
      return
    }

    setDeletingId(callback.id)
    setErrorMessage('')

    try {
      await deleteCallback(callback.id)
      showToast('Callback deleted successfully.')
      if (String(editingCallbackId) === String(callback.id)) {
        closeForm()
      }
      await loadCustomers()
    } catch (error) {
      setErrorMessage(toApiError(error).message)
    } finally {
      setDeletingId(null)
    }
  }

  // Called by the dialog. It throws when the server refuses, so the dialog can
  // show the message; on success the user is taken to the new closing.
  async function handleMoveToClosing(product) {
    try {
      await transferCallback(latestCallback.id, product)
    } catch (error) {
      throw toMoveError(error)
    }

    setShowMoveDialog(false)
    navigate(`/app/closing?lead=${encodeURIComponent(selectedCustomer.leadId)}`)
  }

  if (loading) {
    return <LoadingSpinner message="Loading callback customers..." />
  }

  return (
    <div className="callbacks-page">
      <Toast
        message={toastMessage}
        variant={toastVariant}
        onClose={() => setToastMessage('')}
      />

      <div className="callbacks-header">
        <div>
          <h1>Callbacks / Loopbacks</h1>
          <p>Track customer conversations and follow-up progress.</p>
        </div>

        <span className="callbacks-total">
          {customers.length} Customers
        </span>
      </div>

      {errorMessage && <ErrorMessage message={errorMessage} />}

      <div className="callbacks-container">
        <aside className="callbacks-sidebar">
          <h2>Conversations</h2>

          {customers.length === 0 && !errorMessage && <p>No leads found.</p>}

          {customers.map((customer) => (
            <button
              type="button"
              key={customer.id}
              className={`callback-customer ${
                selectedId === customer.id ? 'active' : ''
              }`}
              onClick={() => {
                setSelectedId(customer.id)
                closeForm()
              }}
            >
              <div className="callback-avatar">
                {customer.name?.charAt(0) || '?'}
              </div>

              <div className="callback-customer-info">
                <strong>{customer.name}</strong>
                <span>{customer.contacts.length} callbacks</span>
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
                  <p>{selectedCustomer.company}</p>
                  <p>{selectedCustomer.phone}</p>
                  <p>{selectedCustomer.email}</p>
                  <small>Lead ID: {selectedCustomer.leadId}</small>
                </div>

                <span
                  className={`conversation-status ${
                    ['Scheduled', 'Continuing'].includes(selectedCustomer.status)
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
                  <span>Total Callbacks</span>
                </div>

                <div>
                  <strong>{selectedCustomer.contacts.length}</strong>
                  <span>Recorded Conversations</span>
                </div>
              </div>

              {transferredCallback && (
                <p className="callback-transferred-note">
                  <span className="callback-transferred-badge">
                    Transferred on{' '}
                    {formatTransferDate(transferredCallback.transferredAt)}
                  </span>
                  This customer was moved to Closing. The transferred callback
                  can no longer be edited or deleted.
                </p>
              )}

              <div className="callback-history-heading">
                <h3>Conversation History</h3>
                <button
                  type="button"
                  className="add-callback-button"
                  onClick={() => {
                    if (showForm) {
                      closeForm()
                    } else {
                      setEditingCallbackId(null)
                      resetForm()
                      setShowForm(true)
                    }
                  }}
                >
                  {showForm ? 'Cancel' : '+ Add Callback'}
                </button>
              </div>

              {showForm && (
                <form className="callback-form" onSubmit={handleSaveCallback}>
                  <h3>
                    {editingCallbackId !== null ? 'Edit Callback' : 'Add New Callback'}
                  </h3>

                  <label htmlFor="callback-customer">Customer Name</label>
                  <input
                    id="callback-customer"
                    type="text"
                    value={selectedCustomer.name || ''}
                    disabled
                  />

                  <label htmlFor="callback-date">Callback Date</label>
                  <input
                    id="callback-date"
                    type="date"
                    value={contactDate}
                    onChange={(event) => {
                      setContactDate(event.target.value)
                      clearFieldError('date')
                    }}
                    aria-invalid={Boolean(fieldErrors.date)}
                    aria-describedby={fieldErrors.date ? 'callback-date-error' : undefined}
                  />
                  {fieldErrors.date && (
                    <p id="callback-date-error" className="callback-field-error">
                      {fieldErrors.date}
                    </p>
                  )}

                  <label htmlFor="callback-time">Callback Time</label>
                  <input
                    id="callback-time"
                    type="time"
                    value={contactTime}
                    onChange={(event) => {
                      setContactTime(event.target.value)
                      clearFieldError('time')
                    }}
                    aria-invalid={Boolean(fieldErrors.time)}
                    aria-describedby={fieldErrors.time ? 'callback-time-error' : undefined}
                  />
                  {fieldErrors.time && (
                    <p id="callback-time-error" className="callback-field-error">
                      {fieldErrors.time}
                    </p>
                  )}

                  <label htmlFor="callback-reason">Callback Reason</label>
                  <input
                    id="callback-reason"
                    type="text"
                    value={reason}
                    onChange={(event) => {
                      setReason(event.target.value)
                      clearFieldError('reason')
                    }}
                    aria-invalid={Boolean(fieldErrors.reason)}
                    aria-describedby={fieldErrors.reason ? 'callback-reason-error' : undefined}
                  />
                  {fieldErrors.reason && (
                    <p id="callback-reason-error" className="callback-field-error">
                      {fieldErrors.reason}
                    </p>
                  )}

                  <label htmlFor="callback-description">
                    Conversation Description
                  </label>
                  <textarea
                    id="callback-description"
                    value={description}
                    onChange={(event) => {
                      setDescription(event.target.value)
                      clearFieldError('description')
                    }}
                    placeholder="Enter what happened during this conversation..."
                    rows={4}
                    aria-invalid={Boolean(fieldErrors.description)}
                    aria-describedby={
                      fieldErrors.description
                        ? 'callback-description-error'
                        : undefined
                    }
                  />
                  {fieldErrors.description && (
                    <p
                      id="callback-description-error"
                      className="callback-field-error"
                    >
                      {fieldErrors.description}
                    </p>
                  )}

                  <label htmlFor="callback-status">Customer Status</label>
                  <select
                    id="callback-status"
                    value={newStatus}
                    onChange={(event) => {
                      setNewStatus(event.target.value)
                      clearFieldError('status')
                    }}
                    aria-invalid={Boolean(fieldErrors.status)}
                    aria-describedby={fieldErrors.status ? 'callback-status-error' : undefined}
                  >
                    {CALLBACK_STATUSES.map((status) => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </select>
                  {fieldErrors.status && (
                    <p id="callback-status-error" className="callback-field-error">
                      {fieldErrors.status}
                    </p>
                  )}

                  <div className="callback-form-actions">
                    <button
                      type="submit"
                      className="save-callback-button"
                      disabled={saving}
                    >
                      {saving
                        ? 'Saving...'
                        : editingCallbackId !== null
                          ? 'Save Changes'
                          : 'Save Callback'}
                    </button>
                    {editingCallbackId !== null && (
                      <button
                        type="button"
                        className="cancel-callback-button"
                        onClick={closeForm}
                        disabled={saving}
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
              )}

              <div className="conversation-timeline">
                {selectedCustomer.contacts.map((contact, index) => (
                  <article className="conversation-item" key={contact.id}>
                    <div className="timeline-number">{index + 1}</div>

                    <div className="conversation-message">
                      <div className="message-heading">
                        <strong>{contact.reason}</strong>
                        <time>
                          {contact.date}
                          {contact.time ? ` at ${contact.time.slice(0, 5)}` : ''}
                        </time>
                      </div>

                      <p>{contact.description}</p>
                      <small className="callback-history-status">
                        {contact.status}
                      </small>
                      {contact.transferredToClosing && (
                        <span className="callback-transferred-badge">
                          Transferred on {formatTransferDate(contact.transferredAt)}
                        </span>
                      )}
                      <div className="callback-actions">
                        <button
                          type="button"
                          className="edit-callback-button"
                          onClick={() => handleEditCallback(contact)}
                          disabled={
                            deletingId !== null ||
                            saving ||
                            contact.transferredToClosing
                          }
                          aria-label={`Edit callback ${contact.reason || ''}`}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="delete-callback-button"
                          onClick={() => handleDeleteCallback(contact)}
                          disabled={
                            deletingId !== null ||
                            saving ||
                            contact.transferredToClosing
                          }
                          aria-label={`Delete callback ${contact.reason || ''}`}
                        >
                          {deletingId === contact.id ? 'Deleting...' : 'Delete'}
                        </button>
                        {canMoveToClosing && contact.id === latestCallback.id && (
                          <button
                            type="button"
                            className="move-to-closing-button"
                            onClick={() => setShowMoveDialog(true)}
                            disabled={deletingId !== null || saving}
                          >
                            Move to Closing
                          </button>
                        )}
                      </div>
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

      {showMoveDialog && selectedCustomer && latestCallback && (
        <MoveToClosingDialog
          customerName={selectedCustomer.name}
          onConfirm={handleMoveToClosing}
          onClose={() => setShowMoveDialog(false)}
        />
      )}
    </div>
  )
}

export default CallbacksPage
