
import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'

import { useAuth } from '../../auth/auth-context.js'
import { listLeads } from '../../api/leadsService.js'

import ProfileContainer from './ProfileContainer.jsx'
import Dashboard from './Dashboard.jsx'

function DashboardContainer() {
  const { user } = useAuth()

  const outletContext = useOutletContext() || {}
  const api = outletContext.api || { status: 'checking' }

  const [leads, setLeads] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [searchQuery, setSearchQuery] = useState('')
  const [activeFilter, setActiveFilter] = useState('All')
  const [sortBy, setSortBy] = useState('Newest')
  const [page, setPage] = useState(1)
  const [rowsPerPage, setRowsPerPage] = useState(10)

  // Load leads from the centralized service
  useEffect(() => {
    let isMounted = true

    async function fetchLeads() {
      try {
        setLoading(true)
        setLoadError('')

        const result = await listLeads({
          page: 1,
          pageSize: 1000,
        })

        if (isMounted) {
          setLeads(result.items)
        }
      } catch (error) {
        if (isMounted) {
          setLoadError(error.message || 'Unable to load leads')
        }
      } finally {
        if (isMounted) {
          setLoading(false)
        }
      }
    }

    fetchLeads()

    return () => {
      isMounted = false
    }
  }, [])

  // Dashboard statistics
  const stats = useMemo(() => ({
    total: leads.length,
    hot: leads.filter((lead) => lead.status === 'Hot').length,
    converted: leads.filter(
      (lead) => lead.status === 'Converted'
    ).length,
  }), [leads])

  useEffect(() => {
    setPage(1)
  }, [searchQuery, activeFilter, sortBy, rowsPerPage])

  // Search, filter and sort
  const displayedLeads = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    let filteredLeads = leads.filter((lead) => {
      const matchesSearch =
        !query ||
        [lead.name, lead.email, lead.phone, lead.company].some(
          (value) =>
            String(value || '').toLowerCase().includes(query)
        )

      const matchesStatus =
        activeFilter === 'All' || lead.status === activeFilter

      return matchesSearch && matchesStatus
    })

    filteredLeads = [...filteredLeads]

    switch (sortBy) {
      case 'Oldest':
        filteredLeads.sort(
          (a, b) =>
            new Date(a.createdAt || 0) -
            new Date(b.createdAt || 0)
        )
        break

      case 'Score: high to low':
        filteredLeads.sort(
          (a, b) => (b.score || 0) - (a.score || 0)
        )
        break

      case 'Score: low to high':
        filteredLeads.sort(
          (a, b) => (a.score || 0) - (b.score || 0)
        )
        break

      default:
        filteredLeads.sort(
          (a, b) =>
            new Date(b.createdAt || 0) -
            new Date(a.createdAt || 0)
        )
    }

    return filteredLeads
  }, [leads, searchQuery, activeFilter, sortBy])

  const totalPages = Math.max(
    1,
    Math.ceil(displayedLeads.length / rowsPerPage)
  )

  const currentPage = Math.min(page, totalPages)

  const paginatedLeads = displayedLeads.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  )

  function handleRowsChange(value) {
    setRowsPerPage(Math.max(1, Number(value) || 10))
  }

  const userName = user?.name || 'there'

  return (
    <div className="dash">
      <div className="dash-heading">
        <h1>
          Good to see you, {userName.split(' ')[0]}
        </h1>

        <p>
          Here is what is happening with your leads.
        </p>
      </div>

      <ProfileContainer />

      {loading && <p>Loading leads...</p>}

      {loadError && (
        <p role="alert">
          Unable to load leads: {loadError}
        </p>
      )}

      {!loading && !loadError && (
        <Dashboard
          api={api}
          stats={stats}
          searchQuery={searchQuery}
          activeFilter={activeFilter}
          sortBy={sortBy}
          page={currentPage}
          rowsPerPage={rowsPerPage}
          displayedLeads={displayedLeads}
          paginatedLeads={paginatedLeads}
          totalPages={totalPages}
          onSearchChange={setSearchQuery}
          onFilterChange={setActiveFilter}
          onSortChange={setSortBy}
          onPageChange={setPage}
          onRowsChange={handleRowsChange}
        />
      )}
    </div>
  )
}

export default DashboardContainer
