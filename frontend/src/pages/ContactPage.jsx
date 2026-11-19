
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'

import { getLead } from '../api/leadsService.js'

import ContactMethodsList from '../components/contact/ContactMethodsList'
import ContactMethodForm from '../components/contact/ContactMethodForm'
import PreferredContactSelect from '../components/contact/PreferredContactSelect'
import ContactProgress from '../components/contact/ContactProgress'

import './ContactPage.css'

const MOCK_METHODS = [
  {
    id: 1,
    lead_id: 1,
    type: 'email',
    value: 'john@acme.com',
    note: 'Work email',
    is_preferred: true,
  },
  {
    id: 2,
    lead_id: 1,
    type: 'phone',
    value: '+91 98765 43210',
    note: '',
    is_preferred: false,
  },
  {
    id: 3,
    lead_id: 1,
    type: 'linkedin',
    value: 'https://linkedin.com/in/john-doe',
    note: '',
    is_preferred: false,
  },
]

const MOCK_PROGRESS = {
  contact_status: 'in_progress',
  approach_notes: 'Sent intro email. Waiting for reply.',
  last_contacted_at: '',
  next_follow_up_at: '',
}

function ContactPage() {
  const { leadId } = useParams()

  const [lead, setLead] = useState(null)
  const [loading, setLoading] = useState(Boolean(leadId))
  const [error, setError] = useState('')

  const [methods, setMethods] = useState(MOCK_METHODS)
  const [progress, setProgress] = useState(MOCK_PROGRESS)
  const [formMode, setFormMode] = useState(null)
  const [notification, setNotification] = useState(null)

  useEffect(() => {
    let active = true

    async function loadLead() {
      if (!leadId) {
        setLead(null)
        setLoading(false)
        return
      }

      try {
        setLoading(true)
        setError('')

        const result = await getLead(leadId)

        if (!result) {
          throw new Error('Lead not found.')
        }

        if (active) {
          setLead(result)
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Unable to load lead details.')
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadLead()

    return () => {
      active = false
    }
  }, [leadId])

  const preferred = methods.find((method) => method.is_preferred)

  const showMessage = (type, message) => {
    setNotification({ type, message })
  }

  const handleSubmitMethod = (values) => {
    if (formMode === 'add') {
      const nextId = Math.max(0, ...methods.map((m) => m.id)) + 1

      setMethods((list) => [
        ...list,
        {
          id: nextId,
          lead_id: leadId || lead?.id || 1,
          is_preferred: list.length === 0,
          ...values,
        },
      ])

      showMessage('success', 'Contact method added successfully.')
    } else {
      setMethods((list) =>
        list.map((method) =>
          method.id === formMode.id
            ? { ...method, ...values }
            : method
        )
      )

      showMessage('success', 'Contact method updated successfully.')
    }

    setFormMode(null)
  }

  const handleRemove = (id) => {
    setMethods((list) => {
      const remaining = list.filter((method) => method.id !== id)

      if (
        remaining.length &&
        !remaining.some((method) => method.is_preferred)
      ) {
        remaining[0] = {
          ...remaining[0],
          is_preferred: true,
        }
      }

      return remaining
    })

    showMessage('success', 'Contact method removed.')
  }

  const handleSelectPreferred = (id) => {
    setMethods((list) =>
      list.map((method) => ({
        ...method,
        is_preferred: method.id === id,
      }))
    )

    showMessage('success', 'Preferred contact method updated.')
  }

  const handleSaveProgress = (values) => {
    setProgress(values)
    showMessage('success', 'Contact progress saved successfully.')
  }

  if (loading) {
    return (
      <main className="contact-page">
        Loading lead details...
      </main>
    )
  }

  if (error) {
    return (
      <main className="contact-page">
        <div className="contact-alert contact-alert--error">
          {error}
        </div>
      </main>
    )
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

          <span className="contact-page__lead">
            {lead
              ? `Lead: ${lead.name}`
              : 'No lead selected'}
          </span>
        </div>
      </header>

      {lead && (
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
            Lead ID: {leadId}
          </span>
        </section>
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
          />
        </div>
      </div>
    </main>
  )
}

export default ContactPage
