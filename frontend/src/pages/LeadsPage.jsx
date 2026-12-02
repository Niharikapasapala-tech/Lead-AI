import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import LeadDetails from '../components/leads/LeadDetails.jsx'
import LeadForm from '../components/leads/LeadForm.jsx'
import LeadTable from '../components/leads/LeadTable.jsx'
import ImportLeadsDialog from '../components/leads/ImportLeadsDialog.jsx'

import {
  listLeads,
  createLead,
  updateLead,
  deleteLead,
} from '../api/leadsService.js'

import Toast from '../components/Toast.jsx'

import './LeadsPage.css'
import '../LeadsUi.css'

const DEFAULT_PAGE = 1
const DEFAULT_PAGE_SIZE = 10
const DEFAULT_ORDERING = '-created_at'

function MetricIcon({ children }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export default function LeadsPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  // Read filter values from URL
  const urlSearch = searchParams.get('search') || ''
  const status = searchParams.get('status') || 'All'
  const category = searchParams.get('category') || ''
  const ordering =
    searchParams.get('ordering') || DEFAULT_ORDERING

  const requestedPage =
    Number(searchParams.get('page')) || DEFAULT_PAGE

  const pageSizeValue = Number(
    searchParams.get('page_size')
  )

  const pageSize =
    Number.isInteger(pageSizeValue) && pageSizeValue > 0
      ? pageSizeValue
      : DEFAULT_PAGE_SIZE

  const page =
    Number.isInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : DEFAULT_PAGE

  const [leads, setLeads] = useState([])
  const [loading, setLoading] = useState(true)

  // Search input is separate to support debounce
  const [searchInput, setSearchInput] = useState(urlSearch)

  const [formOpen, setFormOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [viewing, setViewing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [toastMessage, setToastMessage] = useState('')

  // Update URL parameters without removing existing filters
  const updateFilters = (updates, options = {}) => {
    setSearchParams(
      (previousParams) => {
        const params = new URLSearchParams(previousParams)

        Object.entries(updates).forEach(([key, value]) => {
          const isDefault =
            value === '' ||
            value === null ||
            value === undefined ||
            (key === 'status' && value === 'All') ||
            (key === 'page' &&
              Number(value) === DEFAULT_PAGE) ||
            (key === 'page_size' &&
              Number(value) === DEFAULT_PAGE_SIZE) ||
            (key === 'ordering' &&
              value === DEFAULT_ORDERING)

          if (isDefault) {
            params.delete(key)
          } else {
            params.set(key, String(value))
          }
        })

        return params
      },
      options
    )
  }

  // Load leads from API
  const loadLeads = async () => {
    try {
      setLoading(true)

      const result = await listLeads({
        page: 1,
        pageSize: 1000,
      })

      setLeads(result.items || [])
    } catch (error) {
      setToastMessage(
        error.message || 'Unable to load leads'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadLeads()
  }, [])

  // Restore search input when URL changes
  // Supports browser Back and Forward
  useEffect(() => {
    setSearchInput(urlSearch)
  }, [urlSearch])

  // Debounced search
  useEffect(() => {
    if (searchInput === urlSearch) return

    const timer = setTimeout(() => {
      updateFilters(
        {
          search: searchInput.trim(),
          page: DEFAULT_PAGE,
        },
        { replace: true }
      )
    }, 400)

    return () => clearTimeout(timer)
  }, [searchInput, urlSearch])

  // Automatically hide notification after 3 seconds
  useEffect(() => {
    if (!toastMessage) return

    const timer = setTimeout(() => {
      setToastMessage('')
    }, 3000)

    return () => clearTimeout(timer)
  }, [toastMessage])

  // Available categories from existing lead records
  const categories = useMemo(() => {
    return [
      ...new Set(
        leads
          .map((lead) => lead.category)
          .filter(Boolean)
      ),
    ].sort()
  }, [leads])

  // Search, status, category and ordering
  const filteredLeads = useMemo(() => {
    const query = urlSearch.trim().toLowerCase()

    const result = leads.filter((lead) => {
      const matchesQuery =
        !query ||
        [
          lead.name,
          lead.email,
          lead.phone,
          lead.phone_number,
          lead.company,
          lead.company_name,
        ].some((value) =>
          String(value || '').toLowerCase().includes(query)
        )

      const matchesStatus =
        status === 'All' || lead.status === status

      const matchesCategory =
        !category || lead.category === category

      return (
        matchesQuery &&
        matchesStatus &&
        matchesCategory
      )
    })

    // Sort leads
    const sorted = [...result].sort((a, b) => {
      const descending = ordering.startsWith('-')

      const field = descending
        ? ordering.slice(1)
        : ordering

      let valueA
      let valueB

      if (
        field === 'created_at' ||
        field === 'createdAt'
      ) {
        valueA = new Date(
          a.createdAt || a.created_at || 0
        ).getTime()

        valueB = new Date(
          b.createdAt || b.created_at || 0
        ).getTime()
      } else if (field === 'name') {
        valueA = String(a.name || '').toLowerCase()
        valueB = String(b.name || '').toLowerCase()
      } else {
        return 0
      }

      let comparison = 0

      if (valueA < valueB) comparison = -1
      if (valueA > valueB) comparison = 1

      return descending ? -comparison : comparison
    })

    return sorted
  }, [leads, urlSearch, status, category, ordering])

  // Pagination
  const totalPages = Math.max(
    1,
    Math.ceil(filteredLeads.length / pageSize)
  )

  const currentPage = Math.min(page, totalPages)

  const paginatedLeads = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize

    return filteredLeads.slice(
      startIndex,
      startIndex + pageSize
    )
  }, [filteredLeads, currentPage, pageSize])

  // Correct URL if current page becomes invalid
  useEffect(() => {
    if (page > totalPages) {
      updateFilters(
        {
          page: totalPages,
        },
        { replace: true }
      )
    }
  }, [page, totalPages])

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
      setToastMessage(
        error.message || 'Unable to save lead'
      )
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
      setToastMessage(
        'Unable to start validation: Lead ID is missing.'
      )
      return
    }

    setViewing(null)

    navigate(
      `/app/validation/${encodeURIComponent(lead.id)}`
    )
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
      setToastMessage(
        error.message || 'Unable to delete lead'
      )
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
      setToastMessage(
        error.message || 'Unable to update follow-up'
      )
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

  // CSV import API integration is pending.
  // Replace this handler when the backend API is available.
  const handleImportCsv = async () => {
    throw new Error(
      'CSV import is not available yet. Backend integration is pending.'
    )
  }

  // Clear all filters
  const clearFilters = () => {
    setSearchInput('')
    setSearchParams({})
  }

  // Metrics
  const hot = leads.filter(
    (lead) => lead.status === 'Hot'
  ).length

  const warm = leads.filter(
    (lead) => lead.status === 'Warm'
  ).length

  const due = leads.filter(
    (lead) => lead.followUpAt && !lead.followUpDone
  ).length

  const startRecord =
    filteredLeads.length === 0
      ? 0
      : (currentPage - 1) * pageSize + 1

  const endRecord = Math.min(
    currentPage * pageSize,
    filteredLeads.length
  )

  return (
    <div className="leads-page">
      <header className="leads-page-heading">
        <div>
          <span className="leads-kicker">
            LEAD WORKSPACE
          </span>

          <h1>Leads</h1>

          <p>
            Manage prospects, track their status and stay
            on top of follow-ups.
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
            className="btn btn-ghost"
            type="button"
            onClick={() => setImportOpen(true)}
          >
            Import CSV
          </button>

          <button
            className="btn btn-ghost"
            type="button"
            disabled
            title="CSV export API integration is pending"
          >
            Export CSV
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

      <section
        className="leads-metrics"
        aria-label="Lead summary"
      >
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
              <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-1.22-.5-2-1-3-1.07-1.22.02-2.55 2-4 2.5 2 4.5 5 4.5 8 1.5-1 2.5-2 2.5-4 2 2 3 4.5 3 7a9 9 0 1 1-18 0c0-2.5 1.5-5 3.5-6.5-.5 3 0 5 2 5z" />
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
              Showing {startRecord}-{endRecord} of{' '}
              {filteredLeads.length} matching records
            </p>
          </div>

          <div className="leads-filter-controls">
            {/* Search */}
            <input
              value={searchInput}
              onChange={(event) =>
                setSearchInput(event.target.value)
              }
              placeholder="Search name, email, phone or company..."
              aria-label="Search leads"
            />

            {/* Status */}
            <select
              value={status}
              onChange={(event) =>
                updateFilters({
                  status: event.target.value,
                  page: DEFAULT_PAGE,
                })
              }
              aria-label="Filter by lead status"
            >
              {[
                'All',
                'Hot',
                'Warm',
                'Cold',
                'Converted',
              ].map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>

            {/* Category */}
            <select
              value={category}
              onChange={(event) =>
                updateFilters({
                  category: event.target.value,
                  page: DEFAULT_PAGE,
                })
              }
              aria-label="Filter by category"
            >
              <option value="">All categories</option>

              {categories.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>

            {/* Ordering */}
            <select
              value={ordering}
              onChange={(event) =>
                updateFilters({
                  ordering: event.target.value,
                  page: DEFAULT_PAGE,
                })
              }
              aria-label="Sort leads"
            >
              <option value="-created_at">
                Newest first
              </option>

              <option value="created_at">
                Oldest first
              </option>

              <option value="name">
                Name A-Z
              </option>

              <option value="-name">
                Name Z-A
              </option>
            </select>

            {/* Clear filters */}
            <button
              type="button"
              className="btn btn-ghost"
              onClick={clearFilters}
            >
              Clear filters
            </button>
          </div>
        </div>

        {loading ? (
          <p>Loading leads...</p>
        ) : (
          <>
            <LeadTable
              leads={paginatedLeads}
              onView={setViewing}
              onEdit={openEdit}
              onDelete={setDeleting}
              onComplete={completeFollowUp}
              onValidate={handleStartValidation}
            />

            {/* Pagination */}
            <div
              className="leads-pagination"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
                flexWrap: 'wrap',
                padding: '16px',
              }}
            >
              <div>
                <label htmlFor="lead-page-size">
                  Rows per page:{' '}
                </label>

                <select
                  id="lead-page-size"
                  value={pageSize}
                  onChange={(event) =>
                    updateFilters({
                      page_size: Number(
                        event.target.value
                      ),
                      page: DEFAULT_PAGE,
                    })
                  }
                >
                  {[5, 10, 20, 50].map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                }}
              >
                <button
                  className="btn btn-ghost"
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() =>
                    updateFilters({
                      page: currentPage - 1,
                    })
                  }
                >
                  Previous
                </button>

                <span>
                  Page {currentPage} of {totalPages}
                </span>

                <button
                  className="btn btn-ghost"
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() =>
                    updateFilters({
                      page: currentPage + 1,
                    })
                  }
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      <section className="leads-reminder-info">
        <span className="leads-reminder-icon">
          ◷
        </span>

        <div>
          <strong>Follow-up scheduler</strong>

          <p>
            Checks for due follow-ups every minute while
            this app is open. Browser notifications
            require your permission.
          </p>
        </div>

        <span className="leads-reminder-state">
          Active in this session
        </span>
      </section>

      {/* CSV Import Dialog */}
      {importOpen && (
        <ImportLeadsDialog
          onImport={handleImportCsv}
          onCancel={() => setImportOpen(false)}
        />
      )}

      {/* Add or Edit Lead Dialog */}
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

      {/* Lead Details */}
      <LeadDetails
        lead={viewing}
        onClose={() => setViewing(null)}
        onEdit={openEdit}
      />

      {/* Delete Confirmation */}
      {deleting && (
        <div
          className="lead-dialog-backdrop"
          onMouseDown={(event) =>
            event.target === event.currentTarget &&
            setDeleting(null)
          }
        >
          <section
            className="lead-delete-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-lead-title"
          >
            <span className="lead-delete-mark">
              !
            </span>

            <h2 id="delete-lead-title">
              Delete this lead?
            </h2>

            <p>
              <strong>{deleting.name}</strong> will be
              removed from this browser's local lead list.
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