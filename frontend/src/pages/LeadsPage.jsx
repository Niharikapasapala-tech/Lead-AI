
import { useEffect, useMemo, useState } from 'react'
import LeadDetails from '../components/leads/LeadDetails.jsx'
import LeadForm from '../components/leads/LeadForm.jsx'
import LeadTable from '../components/leads/LeadTable.jsx'
import { getLeads, nextLeadId, saveLeads } from '../data/leadStore.js'
import Toast from '../components/Toast.jsx'
import './LeadsPage.css'
import '../LeadsUi.css'

export default function LeadsPage() {
  const [leads, setLeads] = useState(getLeads)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('All')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [viewing, setViewing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [toastMessage, setToastMessage] = useState('')

  // Automatically hide notification after 3 seconds
  useEffect(() => {
    if (!toastMessage) return

    const timer = setTimeout(() => {
      setToastMessage('')
    }, 3000)

    return () => clearTimeout(timer)
  }, [toastMessage])

  const updateLeads = (next) => {
    setLeads(next)
    saveLeads(next)
  }

  const filteredLeads = useMemo(() => {
    const query = search.trim().toLowerCase()

    return leads.filter((lead) => {
      const matchesQuery =
        !query ||
        [lead.name, lead.email, lead.phone, lead.company].some(
          (value) => String(value || '').toLowerCase().includes(query)
        )

      return matchesQuery && (status === 'All' || lead.status === status)
    }).sort(
      (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    )
  }, [leads, search, status])

  const saveLead = (values) => {
    if (editing) {
      updateLeads(
        leads.map((lead) =>
          lead.id === editing.id
            ? { ...lead, ...values, followUpDone: false }
            : lead
        )
      )

      setToastMessage('Lead updated successfully!')
    } else {
      updateLeads([
        {
          ...values,
          id: nextLeadId(leads),
          createdAt: new Date().toISOString(),
          followUpDone: false,
          score: 0,
          tags: [],
        },
        ...leads,
      ])

      setToastMessage('Lead added successfully!')
    }

    setFormOpen(false)
    setEditing(null)
  }

  const openEdit = (lead) => {
    setViewing(null)
    setEditing(lead)
    setFormOpen(true)
  }

  const confirmDelete = () => {
    updateLeads(leads.filter((lead) => lead.id !== deleting.id))
    setDeleting(null)
    setViewing(null)
    setToastMessage('Lead deleted successfully!')
  }

  const completeFollowUp = (lead) =>
    updateLeads(
      leads.map((item) =>
        item.id === lead.id
          ? { ...item, followUpDone: true }
          : item
      )
    )

  const requestNotifications = async () => {
    if (
      'Notification' in window &&
      Notification.permission === 'default'
    ) {
      await Notification.requestPermission()
    }
  }

  const hot = leads.filter((lead) => lead.status === 'Hot').length
  const warm = leads.filter((lead) => lead.status === 'Warm').length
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
          <span>Total leads</span>
          <strong>{leads.length}</strong>
        </article>

        <article>
          <span>Hot leads</span>
          <strong>{hot}</strong>
        </article>

        <article>
          <span>Warm leads</span>
          <strong>{warm}</strong>
        </article>

        <article>
          <span>Open follow-ups</span>
          <strong>{due}</strong>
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

        <LeadTable
          leads={filteredLeads}
          onView={setViewing}
          onEdit={openEdit}
          onDelete={setDeleting}
          onComplete={completeFollowUp}
        />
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
        <span className="leads-reminder-state">Active in this session</span>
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
