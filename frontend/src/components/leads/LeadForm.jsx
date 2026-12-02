
import { useEffect, useState } from 'react'
import './LeadForm.css'

const EMPTY = {
  name: '',
  email: '',
  phone: '',
  company: '',
  city: '',
  budget: '',
  tags: '',
  source: 'Website',
  notes: '',
  followUpAt: '',
}

const SOURCES = ['Website', 'Referral', 'Campaign', 'Social media', 'Other']

const MAX_TAGS = 10
const MAX_TAG_LENGTH = 30

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Backend field names mapped to frontend form field names.
const SERVER_FIELD_MAP = {
  note: 'notes',
  notes: 'notes',
  follow_up_date: 'followUpAt',
  follow_up_at: 'followUpAt',
  followUpAt: 'followUpAt',
}

// Convert a date into the format required by datetime-local.
function toLocalDateTime(value) {
  if (!value) return ''

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return ''

  const offset = date.getTimezoneOffset() * 60000

  return new Date(date.getTime() - offset)
    .toISOString()
    .slice(0, 16)
}

// Convert an existing lead into editable form values.
function toFormState(lead) {
  if (!lead) return { ...EMPTY }

  return {
    ...EMPTY,
    name: lead.name ?? '',
    email: lead.email ?? '',
    phone: lead.phone ?? '',
    company: lead.company ?? '',
    city: lead.city ?? '',
    budget: lead.budget == null ? '' : String(lead.budget),
    tags: Array.isArray(lead.tags)
      ? lead.tags.join(', ')
      : typeof lead.tags === 'string'
        ? lead.tags
        : '',
    source: lead.source || EMPTY.source,
    notes: lead.notes ?? lead.note ?? '',
    followUpAt: toLocalDateTime(
      lead.followUpAt || lead.follow_up_at || lead.follow_up_date
    ),
  }
}

// Convert comma-separated tags into an array.
function parseTags(value) {
  return value
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean)
}

// Validate form values before submitting.
function validate(form) {
  const errors = {}

  if (!form.name.trim()) {
    errors.name = 'Name is required.'
  }

  const email = form.email.trim()

  if (email && !EMAIL_PATTERN.test(email)) {
    errors.email = 'Enter a valid email address.'
  }

  const phone = form.phone.trim()

  if (phone && !/^\d{10}$/.test(phone)) {
    errors.phone = 'Phone number must contain exactly 10 digits.'
  }

  if (form.budget !== '') {
    const budget = Number(form.budget)

    if (!Number.isFinite(budget) || budget < 0) {
      errors.budget = 'Budget must be a valid non-negative number.'
    }
  }

  const tags = parseTags(form.tags)

  if (tags.length > MAX_TAGS) {
    errors.tags = `Use at most ${MAX_TAGS} tags.`
  } else if (tags.some((tag) => tag.length > MAX_TAG_LENGTH)) {
    errors.tags = `Each tag must be ${MAX_TAG_LENGTH} characters or fewer.`
  }

  return errors
}

// Extract a readable message from API validation values.
function getFieldMessage(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item)).join(' ')
  }

  if (typeof value === 'string') {
    return value
  }

  if (value && typeof value === 'object') {
    return value.message || JSON.stringify(value)
  }

  return String(value)
}

// Display an individual field error.
function FieldError({ id, message }) {
  if (!message) return null

  return (
    <small
      id={id}
      role="alert"
      className="lead-field-error"
    >
      {message}
    </small>
  )
}

// Extract API error details from common Axios and API response formats.
function extractServerErrors(error) {
  const data = error?.response?.data ?? error?.data ?? error ?? {}

  const status = error?.response?.status ?? error?.status

  const fieldErrors = {}

  // Support APIs that return { fields: { email: "Invalid" } }.
  const fields = data.fields || {}

  Object.entries(fields).forEach(([field, message]) => {
    const formField = SERVER_FIELD_MAP[field] || field
    fieldErrors[formField] = getFieldMessage(message)
  })

  // Also support standard Django REST Framework responses:
  // { email: ["Invalid email"], name: ["Required"] }
  Object.entries(data).forEach(([field, message]) => {
    if (
      [
        'detail',
        'message',
        'error',
        'non_field_errors',
        'fields',
        'code',
      ].includes(field)
    ) {
      return
    }

    const formField = SERVER_FIELD_MAP[field] || field

    if (Object.hasOwn(EMPTY, formField)) {
      fieldErrors[formField] = getFieldMessage(message)
    }
  })

  if (status === 409) {
    fieldErrors.email =
      fieldErrors.email || 'A lead with this email already exists.'
  }

  const generalMessage =
    data.detail ||
    data.message ||
    data.error ||
    (Array.isArray(data.non_field_errors)
      ? data.non_field_errors.join(' ')
      : data.non_field_errors) ||
    error?.message ||
    'Something went wrong. Please try again.'

  return {
    fieldErrors,
    generalMessage: String(generalMessage),
  }
}

export default function LeadForm({ lead, onSave, onCancel }) {
  const [form, setForm] = useState({ ...EMPTY })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  // Populate the form when editing an existing lead.
  useEffect(() => {
    setForm(toFormState(lead))
    setErrors({})
    setFormError('')
  }, [lead])

  // Update a field and clear its previous validation error.
  const update = (event) => {
    const { name, value } = event.target

    setForm((current) => ({
      ...current,
      [name]: value,
    }))

    setErrors((current) => {
      if (!current[name]) return current

      const next = { ...current }
      delete next[name]

      return next
    })

    setFormError('')
  }

  // Display server-side validation errors.
  const handleServerError = (error) => {
    const { fieldErrors, generalMessage } = extractServerErrors(error)

    setErrors(fieldErrors)

    if (Object.keys(fieldErrors).length === 0) {
      setFormError(generalMessage)
    } else {
      setFormError(generalMessage)
    }
  }

  // Submit the form.
  const submit = async (event) => {
    event.preventDefault()

    if (saving) return

    const nextErrors = validate(form)

    setErrors(nextErrors)
    setFormError('')

    if (Object.keys(nextErrors).length > 0) {
      return
    }

    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      company: form.company.trim(),
      city: form.city.trim(),
      budget: form.budget === '' ? null : Number(form.budget),
      tags: parseTags(form.tags),
      source: form.source,
      notes: form.notes.trim(),
      followUpAt: form.followUpAt
        ? new Date(form.followUpAt).toISOString()
        : null,
    }

    setSaving(true)

    try {
      await onSave(payload)
    } catch (error) {
      handleServerError(error)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="lead-dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) {
          onCancel()
        }
      }}
    >
      <section
        className="lead-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="lead-form-title"
      >
        <header className="lead-dialog-header">
          <div>
            <span className="leads-kicker">
              {lead ? 'UPDATE RECORD' : 'NEW OPPORTUNITY'}
            </span>

            <h2 id="lead-form-title">
              {lead ? 'Edit lead' : 'Add a lead'}
            </h2>
          </div>

          <button
            className="lead-close"
            type="button"
            onClick={onCancel}
            aria-label="Close"
            disabled={saving}
          >
            ×
          </button>
        </header>

        <form onSubmit={submit} noValidate>
          {formError && (
            <p
              role="alert"
              className="lead-field-error lead-form-error"
            >
              {formError}
            </p>
          )}

          <div className="lead-form-grid">
            <label>
              Full name *

              <input
                name="name"
                value={form.name}
                onChange={update}
                placeholder="Enter full name"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={
                  errors.name ? 'lead-name-error' : undefined
                }
              />

              <FieldError
                id="lead-name-error"
                message={errors.name}
              />
            </label>

            <label>
              Email address

              <input
                name="email"
                type="email"
                value={form.email}
                onChange={update}
                placeholder="name@example.com"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={
                  errors.email ? 'lead-email-error' : undefined
                }
              />

              <FieldError
                id="lead-email-error"
                message={errors.email}
              />
            </label>

            <label>
              Phone

              <input
                name="phone"
                type="tel"
                value={form.phone}
                onChange={update}
                maxLength={10}
                inputMode="numeric"
                placeholder="Enter 10-digit phone number"
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={
                  errors.phone ? 'lead-phone-error' : undefined
                }
              />

              <FieldError
                id="lead-phone-error"
                message={errors.phone}
              />
            </label>

            <label>
              Company

              <input
                name="company"
                value={form.company}
                onChange={update}
                placeholder="Company name"
                aria-invalid={Boolean(errors.company)}
                aria-describedby={
                  errors.company ? 'lead-company-error' : undefined
                }
              />

              <FieldError
                id="lead-company-error"
                message={errors.company}
              />
            </label>

            <label>
              City

              <input
                name="city"
                value={form.city}
                onChange={update}
                placeholder="City"
                aria-invalid={Boolean(errors.city)}
                aria-describedby={
                  errors.city ? 'lead-city-error' : undefined
                }
              />

              <FieldError
                id="lead-city-error"
                message={errors.city}
              />
            </label>

            <label>
              Budget

              <input
                name="budget"
                type="number"
                min="0"
                value={form.budget}
                onChange={update}
                placeholder="Estimated budget"
                aria-invalid={Boolean(errors.budget)}
                aria-describedby={
                  errors.budget ? 'lead-budget-error' : undefined
                }
              />

              <FieldError
                id="lead-budget-error"
                message={errors.budget}
              />
            </label>

            <label>
              Source

              <select
                name="source"
                value={form.source}
                onChange={update}
                aria-invalid={Boolean(errors.source)}
                aria-describedby={
                  errors.source ? 'lead-source-error' : undefined
                }
              >
                {SOURCES.map((source) => (
                  <option key={source} value={source}>
                    {source}
                  </option>
                ))}
              </select>

              <FieldError
                id="lead-source-error"
                message={errors.source}
              />
            </label>

            <label>
              Tags

              <input
                name="tags"
                value={form.tags}
                onChange={update}
                placeholder="e.g. priority, enterprise, demo"
                aria-invalid={Boolean(errors.tags)}
                aria-describedby={
                  errors.tags ? 'lead-tags-error' : undefined
                }
              />

              <FieldError
                id="lead-tags-error"
                message={errors.tags}
              />
            </label>

            <label className="lead-form-wide">
              Follow-up date and time

              <input
                name="followUpAt"
                type="datetime-local"
                value={form.followUpAt}
                onChange={update}
                aria-invalid={Boolean(errors.followUpAt)}
                aria-describedby={
                  errors.followUpAt ? 'lead-followup-error' : undefined
                }
              />

              <FieldError
                id="lead-followup-error"
                message={errors.followUpAt}
              />
            </label>

            <label className="lead-form-wide">
              Notes

              <textarea
                name="notes"
                rows="3"
                value={form.notes}
                onChange={update}
                placeholder="Add notes or next steps"
                aria-invalid={Boolean(errors.notes)}
                aria-describedby={
                  errors.notes ? 'lead-notes-error' : undefined
                }
              />

              <FieldError
                id="lead-notes-error"
                message={errors.notes}
              />
            </label>
          </div>

          <footer className="lead-dialog-actions">
            <button
              className="btn btn-ghost"
              type="button"
              onClick={onCancel}
              disabled={saving}
            >
              Cancel
            </button>

            <button
              className="btn btn-primary"
              type="submit"
              disabled={saving}
            >
              {saving
                ? 'Saving...'
                : lead
                  ? 'Save changes'
                  : 'Create lead'}
            </button>
          </footer>
        </form>
      </section>
    </div>
  )
}
