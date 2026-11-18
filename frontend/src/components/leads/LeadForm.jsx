
import { useEffect, useState } from 'react'

const EMPTY = {
  name: '',
  email: '',
  phone: '',
  company: '',
  status: 'Warm',
  source: 'Website',
  notes: '',
  followUpAt: '',
}

function toLocalDateTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16)
}

export default function LeadForm({ lead, onSave, onCancel }) {
  const [form, setForm] = useState(EMPTY)
  const [phoneError, setPhoneError] = useState('')

  useEffect(() => {
    setForm(
      lead
        ? { ...EMPTY, ...lead, followUpAt: toLocalDateTime(lead.followUpAt) }
        : EMPTY
    )
    setPhoneError('')
  }, [lead])

  const update = (event) => {
    const { name, value } = event.target

    setForm((current) => ({
      ...current,
      [name]: value,
    }))

    if (name === 'phone') {
      setPhoneError('')
    }
  }

  const submit = (event) => {
    event.preventDefault()

    const phone = form.phone.trim()

    if (!/^\d{10}$/.test(phone)) {
      setPhoneError('Phone number must contain exactly 10 digits')
      return
    }

    setPhoneError('')

    onSave({
      ...form,
      name: form.name.trim(),
      email: form.email.trim(),
      phone,
      company: form.company.trim(),
      followUpAt: form.followUpAt
        ? new Date(form.followUpAt).toISOString()
        : '',
    })
  }

  return (
    <div
      className="lead-dialog-backdrop"
      onMouseDown={(event) =>
        event.target === event.currentTarget && onCancel()
      }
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
          >
            ×
          </button>
        </header>

        <form onSubmit={submit}>
          <div className="lead-form-grid">
            <label>
              Full name *
              <input
                name="name"
                value={form.name}
                onChange={update}
                required
                placeholder="Enter full name"
              />
            </label>

            <label>
              Email address *
              <input
                name="email"
                type="email"
                value={form.email}
                onChange={update}
                required
                placeholder="name@example.com"
              />
            </label>

            <label>
              Phone *
              <input
                name="phone"
                type="tel"
                value={form.phone}
                onChange={update}
                required
                maxLength={10}
                inputMode="numeric"
                placeholder="Enter 10-digit phone number"
                aria-invalid={Boolean(phoneError)}
              />
              {phoneError && (
                <small role="alert" style={{ color: 'red' }}>
                  {phoneError}
                </small>
              )}
            </label>

            <label>
              Company
              <input
                name="company"
                value={form.company}
                onChange={update}
                placeholder="Company name"
              />
            </label>

            <label>
              Status
              <select name="status" value={form.status} onChange={update}>
                <option>Hot</option>
                <option>Warm</option>
                <option>Cold</option>
                <option>Converted</option>
              </select>
            </label>

            <label>
              Source
              <select name="source" value={form.source} onChange={update}>
                <option>Website</option>
                <option>Referral</option>
                <option>Campaign</option>
                <option>Social media</option>
                <option>Other</option>
              </select>
            </label>

            <label className="lead-form-wide">
              Follow-up date and time
              <input
                name="followUpAt"
                type="datetime-local"
                value={form.followUpAt}
                onChange={update}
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
              />
            </label>
          </div>

          <footer className="lead-dialog-actions">
            <button className="btn btn-ghost" type="button" onClick={onCancel}>
              Cancel
            </button>
            <button className="btn btn-primary" type="submit">
              {lead ? 'Save changes' : 'Create lead'}
            </button>
          </footer>
        </form>
      </section>
    </div>
  )
}
