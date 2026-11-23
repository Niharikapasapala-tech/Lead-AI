
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'

import { getLead, listLeads } from '../api/leadsService.js'

import {
  getContactMethods,
  addContactMethod,
  updateContactMethod,
  deleteContactMethod,
  savePreferredContact,
  getContactProgress,
  updateContactProgress,
  completeContactStage,
  isContactStageComplete,
} from '../api/contactService.js'

import ContactMethodsList from '../components/contact/ContactMethodsList'
import ContactMethodForm from '../components/contact/ContactMethodForm'
import PreferredContactSelect from '../components/contact/PreferredContactSelect'
import ContactProgress from '../components/contact/ContactProgress'

import './ContactPage.css'

function ContactPage() {
  const { leadId } = useParams()

  // Lead selection
  const [availableLeads, setAvailableLeads] = useState([])
  const [selectedLeadId, setSelectedLeadId] = useState('')
  const [leadsLoading, setLeadsLoading] = useState(true)
  const [leadsError, setLeadsError] = useState('')

  const activeLeadId = leadId || selectedLeadId

  const [lead, setLead] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [methods, setMethods] = useState([])

  const [progress, setProgress] = useState({
    contact_status: 'not_contacted',
    approach_notes: '',
    last_contacted_at: '',
    next_follow_up_at: '',
  })

  const [formMode, setFormMode] = useState(null)
  const [notification, setNotification] = useState(null)
  const [completed, setCompleted] = useState(false)
  const [saving, setSaving] = useState(false)

  // Load all leads for the selection dropdown
  useEffect(() => {
    let active = true

    async function loadLeads() {
      try {
        setLeadsLoading(true)
        setLeadsError('')

        const result = await listLeads({
          page: 1,
          pageSize: 1000,
        })

        if (active) {
          setAvailableLeads(result.items || [])
        }
      } catch (err) {
        if (active) {
          setLeadsError(err.message || 'Unable to load leads.')
        }
      } finally {
        if (active) {
          setLeadsLoading(false)
        }
      }
    }

    loadLeads()

    return () => {
      active = false
    }
  }, [])

  // Load contact data whenever a lead is selected
  useEffect(() => {
    let active = true

    async function loadContactData() {
      if (!activeLeadId) {
        setLead(null)
        setMethods([])
        setCompleted(false)
        setLoading(false)
        return
      }

      try {
        setLoading(true)
        setError('')
        setNotification(null)
        setFormMode(null)

        const [
          leadResult,
          methodsResult,
          progressResult,
          completedResult,
        ] = await Promise.all([
          getLead(activeLeadId),
          getContactMethods(activeLeadId),
          getContactProgress(activeLeadId),
          isContactStageComplete(activeLeadId),
        ])

        if (!leadResult) {
          throw new Error('Lead not found.')
        }

        if (active) {
          setLead(leadResult)
          setMethods(methodsResult)
          setProgress(progressResult)
          setCompleted(completedResult)
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Unable to load Contact data.')
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadContactData()

    return () => {
      active = false
    }
  }, [activeLeadId])

  const preferred = methods.find(
    (method) => method.is_preferred
  )

  const showMessage = (type, message) => {
    setNotification({ type, message })
  }

  const handleLeadChange = (event) => {
    setSelectedLeadId(event.target.value)
  }

  const handleSubmitMethod = async (values) => {
    try {
      setSaving(true)

      if (formMode === 'add') {
        const newMethod = await addContactMethod(activeLeadId, {
          ...values,
          is_preferred: methods.length === 0,
        })

        setMethods((list) => [...list, newMethod])

        showMessage('success', 'Contact method added successfully.')
      } else {
        const updatedMethod = await updateContactMethod(
          formMode.id,
          values
        )

        setMethods((list) =>
          list.map((method) =>
            method.id === formMode.id ? updatedMethod : method
          )
        )

        showMessage('success', 'Contact method updated successfully.')
      }

      setFormMode(null)
    } catch (err) {
      showMessage('error', err.message || 'Unable to save contact method.')
    } finally {
      setSaving(false)
    }
  }

  const handleRemove = async (id) => {
    try {
      await deleteContactMethod(id)

      const remaining = methods.filter(
        (method) => method.id !== id
      )

      if (
        remaining.length > 0 &&
        !remaining.some((method) => method.is_preferred)
      ) {
        await savePreferredContact(activeLeadId, remaining[0].id)

        remaining[0] = {
          ...remaining[0],
          is_preferred: true,
        }
      }

      setMethods(remaining)

      showMessage('success', 'Contact method removed.')
    } catch (err) {
      showMessage('error', err.message || 'Unable to remove contact method.')
    }
  }

  const handleSelectPreferred = async (id) => {
    try {
      await savePreferredContact(activeLeadId, id)

      setMethods((list) =>
        list.map((method) => ({
          ...method,
          is_preferred: method.id === id,
        }))
      )

      showMessage('success', 'Preferred contact method updated.')
    } catch (err) {
      showMessage('error', err.message || 'Unable to update preferred contact.')
    }
  }

  const handleSaveProgress = async (values) => {
    try {
      setSaving(true)

      const savedProgress = await updateContactProgress(
        activeLeadId,
        values
      )

      setProgress(savedProgress)

      showMessage('success', 'Contact progress saved successfully.')
    } catch (err) {
      showMessage('error', err.message || 'Unable to save contact progress.')
    } finally {
      setSaving(false)
    }
  }

  const handleCompleteContact = async () => {
    const confirmed = window.confirm(
      'Are you sure you want to complete this Contact stage? This will make the lead eligible for Callbacks.'
    )

    if (!confirmed) return

    try {
      setSaving(true)

      await completeContactStage(activeLeadId)

      setCompleted(true)

      showMessage(
        'success',
        'Contact stage completed. This lead is now eligible for Callbacks.'
      )
    } catch (err) {
      showMessage('error', err.message || 'Unable to complete Contact stage.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="contact-page">
      <header className="contact-page__header">
        <div>
          <span className="contact-page__eyebrow">
            LEAD MANAGEMENT
          </span>

          <h1>Contact Management</h1>

          <p>
            Manage contact methods and track communication progress.
          </p>
        </div>
      </header>

      {/* Lead selection */}
      <section className="contact-lead-selector">
        <label htmlFor="contact-lead-select">
          Select a lead
        </label>

        {leadsLoading ? (
          <p>Loading leads...</p>
        ) : leadsError ? (
          <p className="contact-alert contact-alert--error">
            {leadsError}
          </p>
        ) : availableLeads.length === 0 ? (
          <div className="contact-empty-state">
            <h2>No leads available</h2>
            <p>
              Add a lead first before managing contact activities.
            </p>
        </div>
        ) : (
          <select
            id="contact-lead-select"
            value={activeLeadId || ''}
            onChange={handleLeadChange}
            disabled={Boolean(leadId)}
          >
            <option value="">
              -- Select a lead --
            </option>

            {availableLeads.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} - {item.company || 'No company'} ({item.id})
              </option>
            ))}
          </select>
        )}
      </section>

      {loading && (
        <p>Loading contact details...</p>
      )}

      {error && (
        <div className="contact-alert contact-alert--error" role="alert">
          {error}
        </div>
      )}

      {notification && (
        <div
          className={`contact-alert contact-alert--${notification.type}`}
          role={notification.type === 'error' ? 'alert' : 'status'}
        >
          <span>{notification.message}</span>

          <button
            type="button"
            onClick={() => setNotification(null)}
            aria-label="Dismiss notification"
          >
            ×
          </button>
        </div>
      )}

      {!activeLeadId && !leadsLoading && availableLeads.length > 0 && (
        <div className="contact-empty-state">
          <h2>No lead selected</h2>
          <p>Select a lead above to view its contact information and history.</p>
        </div>
      )}

      {lead && !loading && !error && (
        <>
          {/* Selected lead details */}
          <section className="contact-lead-card">
            <h2>Selected Lead</h2>

            <div className="contact-lead-details">
              <div>
                <span>Name</span>
                <strong>{lead.name || 'Not available'}</strong>
              </div>

              <div>
                <span>Email</span>
                <strong>{lead.email || 'Not available'}</strong>
              </div>

              <div>
                <span>Phone</span>
                <strong>{lead.phone || 'Not available'}</strong>
              </div>

              <div>
                <span>Company</span>
                <strong>{lead.company || 'Not available'}</strong>
              </div>
            </div>

            <span className="contact-lead-id">
              Lead ID: {activeLeadId}
            </span>
          </section>

          {/* Contact workspace */}
          <div className="contact-page__grid">
            <div className="contact-page__col">
              {formMode ? (
                <ContactMethodForm
                  key={formMode === 'add' ? 'add' : formMode.id}
                  initialValue={
                    formMode === 'add' ? null : formMode
                  }
                  onSubmit={handleSubmitMethod}
                  onCancel={() => setFormMode(null)}
                />
              ) : (
                <ContactMethodsList
                  methods={methods}
                  onAdd={() => setFormMode('add')}
                  onEdit={(method) => setFormMode(method)}
                  onRemove={handleRemove}
                />
              )}

              <PreferredContactSelect
                methods={methods}
                selectedId={preferred ? preferred.id : null}
                onChange={handleSelectPreferred}
              />
            </div>

            <div className="contact-page__col">
              <ContactProgress
                progress={progress}
                onSave={handleSaveProgress}
                saving={saving}
              />
            </div>
          </div>

          {/* Complete contact stage */}
          <section className="contact-completion">
            {completed ? (
              <p>
                Contact stage completed. This lead is eligible for Callbacks.
              </p>
            ) : (
              <>
                <h2>Complete Contact Stage</h2>

                <p>
                  When you have finished the Contact stage, click below
                  to make this lead eligible for Callbacks.
                </p>

                <button
                  type="button"
                  onClick={handleCompleteContact}
                  disabled={saving}
                >
                  {saving ? 'Processing...' : 'Complete Contact Stage'}
                </button>
              </>
            )}
          </section>
        </>
      )}
    </main>
  )
}

export default ContactPage
