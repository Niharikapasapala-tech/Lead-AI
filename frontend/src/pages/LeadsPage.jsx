
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import LeadDetails from '../components/leads/LeadDetails.jsx'
import LeadForm from '../components/leads/LeadForm.jsx'
import LeadTable from '../components/leads/LeadTable.jsx'

import {
  listLeads,
  createLead,
  updateLead,
  deleteLead,
} from '../api/leadsService.js'

import Toast from '../components/Toast.jsx'

import './LeadsPage.css'
import '../LeadsUi.css'

function MetricIcon({ children }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round"
      strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}

export default function LeadsPage() {
  const navigate = useNavigate()

  const [leads, setLeads] = useState([])
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('All')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [viewing, setViewing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [toastMessage, setToastMessage] = useState('')

  // Load leads from service
  const loadLeads = async () => {
    try {
      setLoading(true)

      const result = await listLeads({
        page: 1,
        pageSize: 1000,
      })

      setLeads(result.items)
    } catch (error) {
      setToastMessage(error.message || 'Unable to load leads')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadLeads()
  }, [])

  // Automatically hide notification after 3 seconds
  useEffect(() => {
    if (!toastMessage) return

    const timer = setTimeout(() => {
      setToastMessage('')
    }, 3000)

    return () => clearTimeout(timer)
  }, [toastMessage])

  // Search and status filtering
  const filteredLeads = useMemo(() => {
    const query = search.trim().toLowerCase()

    return leads
      .filter((lead) => {
        const matchesQuery =
          !query ||
          [lead.name, lead.email, lead.phone, lead.company].some(
            (value) =>
              String(value || '').toLowerCase().includes(query)
          )

        return (
          matchesQuery &&
          (status === 'All' || lead.status === status)
        )
      })
      .sort(
        (a, b) =>
          new Date(b.createdAt || 0) -
          new Date(a.createdAt || 0)
      )
  }, [leads, search, status])

  // Add or update a lead
  const saveLead = async (values) => {
    try {
      if (editing) {
        await updateLead(editing.id, {
          ...values,
          followUpDone: false,
        })

        setToastMessage('Lead updated successfully!')
      } else {
        await createLead(values)

        setToastMessage('Lead added successfully!')
      }

      await loadLeads()

      setFormOpen(false)
      setEditing(null)
    } catch (error) {
      setToastMessage(error.message || 'Unable to save lead')
    }
  }

  // Open edit form
  const openEdit = (lead) => {
    setViewing(null)
    setEditing(lead)
    setFormOpen(true)
  }

  // Start validation for selected lead
  const handleStartValidation = (lead) => {
    if (!lead?.id) {
      setToastMessage('Unable to start validation: Lead ID is missing.')
      return
    }

    setViewing(null)

    navigate(`/app/validation/${encodeURIComponent(lead.id)}`)
  }

  // Delete a lead
  const confirmDelete = async () => {
    if (!deleting) return

    try {
      await deleteLead(deleting.id)

      setDeleting(null)
      setViewing(null)

      setToastMessage('Lead deleted successfully!')

      await loadLeads()
    } catch (error) {
      setToastMessage(error.message || 'Unable to delete lead')
    }
  }

  // Complete follow-up
  const completeFollowUp = async (lead) => {
    try {
      await updateLead(lead.id, {
        followUpDone: true,
      })

      await loadLeads()
    } catch (error) {
      setToastMessage(error.message || 'Unable to update follow-up')
    }
  }

  // Request browser notifications
  const requestNotifications = async () => {
    if (
      'Notification' in window &&
      Notification.permission === 'default'
    ) {
      await Notification.requestPermission()
    }
  }

  const hot = leads.filter(
    (lead) => lead.status === 'Hot'
  ).length

  const warm = leads.filter(
    (lead) => lead.status === 'Warm'
  ).length

  const due = leads.filter(
    (lead) => lead.followUpAt && !lead.followUpDone
  ).length

  return (
    <div className="leads-page">
      <header className="leads-page-heading">
        <div>
          <span className="leads-kicker">LEAD WORKSPACE</span>

          <h1>Leads</h1>

          <p>
            Manage prospects, track their status and stay on top of follow-ups.
          </p>
        </div>

        <div className="leads-heading-buttons">
          <button
            className="btn btn-ghost"
            type="button"
            onClick={requestNotifications}
          >
            Enable reminders
          </button>

          <button
            className="btn btn-primary"
            type="button"
            onClick={() => {
              setEditing(null)
              setFormOpen(true)
            }}
          >
            ＋ Add lead
          </button>
        </div>
      </header>

      <section className="leads-metrics" aria-label="Lead summary">
        <article>
    <div className="lm-icon lm-blue">
      <MetricIcon>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </MetricIcon>
    </div>
    <div className="lm-body">
      <span>Total leads</span>
      <strong>{leads.length}</strong>
    </div>
  </article>

  <article>
    <div className="lm-icon lm-red">
      <MetricIcon>
        <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
      </MetricIcon>
    </div>
    <div className="lm-body">
      <span>Hot leads</span>
      <strong>{hot}</strong>
    </div>
  </article>

  <article>
    <div className="lm-icon lm-amber">
      <MetricIcon>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
      </MetricIcon>
    </div>
    <div className="lm-body">
      <span>Warm leads</span>
      <strong>{warm}</strong>
    </div>
  </article>

  <article>
    <div className="lm-icon lm-green">
      <MetricIcon>
        <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
        <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
      </MetricIcon>
    </div>
    <div className="lm-body">
      <span>Open follow-ups</span>
      <strong>{due}</strong>
    </div>
  </article>

      </section>

      <section className="leads-card">
        <div className="leads-card-toolbar">
          <div>
            <h2>All leads</h2>
            <p>
              Showing {filteredLeads.length} of {leads.length} records
            </p>
          </div>

          <div className="leads-filter-controls">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, email, phone or company..."
              aria-label="Search leads"
            />

            <select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              aria-label="Filter by lead status"
            >
              {['All', 'Hot', 'Warm', 'Cold', 'Converted'].map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <p>Loading leads...</p>
        ) : (
          <LeadTable
            leads={filteredLeads}
            onView={setViewing}
            onEdit={openEdit}
            onDelete={setDeleting}
            onComplete={completeFollowUp}
            onValidate={handleStartValidation}
          />
        )}
      </section>

      <section className="leads-reminder-info">
        <span className="leads-reminder-icon">◷</span>

        <div>
          <strong>Follow-up scheduler</strong>

          <p>
            Checks for due follow-ups every minute while this app is open.
            Browser notifications require your permission.
          </p>
        </div>

        <span className="leads-reminder-state">
          Active in this session
        </span>
      </section>

      {formOpen && (
        <LeadForm
          lead={editing}
          onSave={saveLead}
          onCancel={() => {
            setFormOpen(false)
            setEditing(null)
          }}
        />
      )}

      <LeadDetails
        lead={viewing}
        onClose={() => setViewing(null)}
        onEdit={openEdit}
      />

      {deleting && (
        <div
          className="lead-dialog-backdrop"
          onMouseDown={(event) =>
            event.target === event.currentTarget && setDeleting(null)
          }
        >
          <section
            className="lead-delete-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-lead-title"
          >
            <span className="lead-delete-mark">!</span>

            <h2 id="delete-lead-title">Delete this lead?</h2>

            <p>
              <strong>{deleting.name}</strong> will be removed from this
              browser's local lead list.
            </p>

            <footer className="lead-dialog-actions">
              <button
                className="btn btn-ghost"
                type="button"
                onClick={() => setDeleting(null)}
              >
                Cancel
              </button>

              <button
                className="btn lead-danger-button"
                type="button"
                onClick={confirmDelete}
              >
                Delete lead
              </button>
            </footer>
          </section>
        </div>
      )}

      <Toast
        message={toastMessage}
        onClose={() => setToastMessage('')}
      />
    </div>
  )
}
