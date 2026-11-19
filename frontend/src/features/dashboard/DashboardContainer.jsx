import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'

import { useAuth } from '../../auth/auth-context.js'
import {
  demoLeads,
  demoStats,
} from '../../data/demoLeads.js'

import ProfileContainer from './ProfileContainer.jsx'
import Dashboard from './Dashboard.jsx'

function DashboardContainer() {
  const { user } = useAuth()

  const outletContext = useOutletContext() || {}
  const api = outletContext.api || { status: 'checking' }

  const [searchQuery, setSearchQuery] = useState('')
  const [activeFilter, setActiveFilter] = useState('All')
  const [sortBy, setSortBy] = useState('Newest')
  const [page, setPage] = useState(1)
  const [rowsPerPage, setRowsPerPage] = useState(10)

  useEffect(() => {
    setPage(1)
  }, [searchQuery, activeFilter, sortBy, rowsPerPage])

  const displayedLeads = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    let leads = demoLeads.filter((lead) => {
      const matchesSearch =
        !query ||
        [lead.name, lead.email].some((value) =>
          String(value || '').toLowerCase().includes(query),
        )

      const matchesStatus =
        activeFilter === 'All' || lead.status === activeFilter

      return matchesSearch && matchesStatus
    })

    leads = [...leads]

    switch (sortBy) {
      case 'Oldest':
        leads.sort(
          (a, b) =>
            new Date(a.createdAt || 0) -
            new Date(b.createdAt || 0),
        )
        break

      case 'Score: high to low':
        leads.sort(
          (a, b) => (b.score || 0) - (a.score || 0),
        )
        break

      case 'Score: low to high':
        leads.sort(
          (a, b) => (a.score || 0) - (b.score || 0),
        )
        break

      default:
        leads.sort(
          (a, b) =>
            new Date(b.createdAt || 0) -
            new Date(a.createdAt || 0),
        )
    }

    return leads
  }, [searchQuery, activeFilter, sortBy])

  const totalPages = Math.max(
    1,
    Math.ceil(displayedLeads.length / rowsPerPage),
  )

  const currentPage = Math.min(page, totalPages)

  const paginatedLeads = displayedLeads.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage,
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
          All numbers below are sample data.
        </p>
      </div>

      <ProfileContainer />

      <Dashboard
        api={api}
        stats={demoStats}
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
    </div>
  )
}

export default DashboardContainer