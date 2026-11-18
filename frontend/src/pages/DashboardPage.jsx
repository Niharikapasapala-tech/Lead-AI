<<<<<<< Updated upstream

import { useEffect, useMemo, useState } from 'react'
=======
import { useEffect, useState } from 'react'
import { useUser } from '@clerk/react'
>>>>>>> Stashed changes
import { Link, useOutletContext } from 'react-router-dom'

import AiChatBubble from '../components/AiChatBubble.jsx'
import AiInsightCard from '../components/AiInsightCard.jsx'
import AiQuickPrompts from '../components/AiQuickPrompts.jsx'
import AiSuggestionBox from '../components/AiSuggestionBox.jsx'
import AiTypingIndicator from '../components/AiTypingIndicator.jsx'
import ContactButtons from '../components/ContactButtons.jsx'
import FollowUpReminder from '../components/FollowUpReminder.jsx'
import LeadFilterTabs from '../components/LeadFilterTabs.jsx'
import LeadScoreBar from '../components/LeadScoreBar.jsx'
import LeadSearchBox from '../components/LeadSearchBox.jsx'
import LeadSortSelect from '../components/LeadSortSelect.jsx'
import LeadStatsCards from '../components/LeadStatsCards.jsx'
import LeadStatusBadge from '../components/LeadStatusBadge.jsx'
import LeadTags from '../components/LeadTags.jsx'
import Pagination from '../components/Pagination.jsx'
import RowsPerPage from '../components/RowsPerPage.jsx'
import UserAvatar from '../components/UserAvatar.jsx'

import { useAuth } from '../auth/auth-context.js'
import { demoFollowUps, demoLeads, demoStats } from '../data/demoLeads.js'
import ErrorBoundary from '../shared/ErrorBoundary.jsx'

import './DashboardPage.css'

function DashboardPage() {
  const { user: authUser } = useAuth()
  const { isLoaded, isSignedIn, user: clerkUser } = useUser()
  const { api } = useOutletContext()

<<<<<<< Updated upstream
  // Search, filter, sorting and pagination states
  const [searchQuery, setSearchQuery] = useState('')
  const [activeFilter, setActiveFilter] = useState('All')
  const [sortBy, setSortBy] = useState('Newest')
  const [page, setPage] = useState(1)
  const [rowsPerPage, setRowsPerPage] = useState(10)

  // Filter and sort leads
  const displayedLeads = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    let leads = demoLeads.filter((lead) => {
      const matchesSearch =
        !query ||
        [lead.name, lead.email].some((value) =>
          String(value || '').toLowerCase().includes(query)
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
            new Date(b.createdAt || 0)
        )
        break

      case 'Score: high to low':
        leads.sort(
          (a, b) => (b.score || 0) - (a.score || 0)
        )
        break

      case 'Score: low to high':
        leads.sort(
          (a, b) => (a.score || 0) - (b.score || 0)
        )
        break

      default:
        leads.sort(
          (a, b) =>
            new Date(b.createdAt || 0) -
            new Date(a.createdAt || 0)
        )
    }

    return leads
  }, [searchQuery, activeFilter, sortBy])

  // Calculate pagination
  const totalPages = Math.max(
    1,
    Math.ceil(displayedLeads.length / rowsPerPage)
  )

  const currentPage = Math.min(page, totalPages)

  const paginatedLeads = displayedLeads.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  )

  // Reset page when search, filter or sorting changes
  useEffect(() => {
    setPage(1)
  }, [searchQuery, activeFilter, sortBy, rowsPerPage])
=======
  const userName =
    clerkUser?.fullName ||
    clerkUser?.firstName ||
    authUser?.name ||
    'there'

  const userEmail =
    clerkUser?.primaryEmailAddress?.emailAddress || ''

  const userImage = clerkUser?.imageUrl

  const [firstName, setFirstName] = useState('')
const [lastName, setLastName] = useState('')
const [username, setUsername] = useState('')
const [saving, setSaving] = useState(false)
const [message, setMessage] = useState('')
const [error, setError] = useState('')

useEffect(() => {
  if (clerkUser) {
    setFirstName(clerkUser.firstName || '')
    setLastName(clerkUser.lastName || '')
    setUsername(clerkUser.username || '')
  }
}, [clerkUser])

async function handleProfileSave(event) {
  event.preventDefault()

  setSaving(true)
  setMessage('')
  setError('')

  try {
    await clerkUser.update({
  firstName: firstName.trim(),
  lastName: lastName.trim(),
  username: username.trim(),
})

    setMessage('Profile updated successfully!')
  } catch (err) {
    setError(err.message || 'Unable to update profile.')
  } finally {
    setSaving(false)
  }
}
>>>>>>> Stashed changes

  return (
    <div className="dash">
      <div className="dash-heading">
<<<<<<< Updated upstream
        <h1>
          Good to see you, {user?.name?.split(' ')[0] ?? 'there'}
        </h1>
        <p>
          Here is what is happening with your leads. All numbers below are sample data.
        </p>
=======
  <h1>Good to see you, {userName.split(' ')[0]}</h1>
  <p>Here is what is happening with your leads. All numbers below are sample data.</p>
</div>

<section className="dash-panel profile-card">
  <h2>My Profile</h2>

  {!isLoaded ? (
    <p>Loading profile...</p>
  ) : isSignedIn ? (
    <>
      <div className="profile-details">
        <img
          src={userImage}
          alt="User profile"
          className="profile-image"
        />

        <div>
          <h3>{clerkUser.fullName || 'User'}</h3>
          <p>{userEmail || 'No email available'}</p>
          <p><strong>Username:</strong> {clerkUser.username || 'Not set'}</p>
          <p><strong>User ID:</strong> {clerkUser.id}</p>
        </div>
>>>>>>> Stashed changes
      </div>

      <form onSubmit={handleProfileSave} className="profile-form">
        <label>First Name</label>
        <input
          type="text"
          value={firstName}
          onChange={(event) => setFirstName(event.target.value)}
          required
        />

        <label>Last Name</label>
        <input
          type="text"
          value={lastName}
          onChange={(event) => setLastName(event.target.value)}
          required
        />

        <label>Username</label>
<input
  type="text"
  value={username}
  onChange={(event) => setUsername(event.target.value)}
  required
/>

        <label>Email Address</label>
        <input
          type="email"
          value={userEmail}
          disabled
        />

        <button type="submit" disabled={saving}>
          {saving ? 'Saving...' : 'Save Changes'}
        </button>

        {message && <p className="profile-success">{message}</p>}
        {error && <p className="profile-error">{error}</p>}
      </form>
    </>
  ) : (
    <p>Please sign in to view your profile.</p>
  )}
</section>

      <ErrorBoundary name="Lead stats">
        <LeadStatsCards
          total={demoStats.total}
          hot={demoStats.hot}
          converted={demoStats.converted}
        />
      </ErrorBoundary>

      <div className="dash-grid">
        <section
          className="dash-panel dash-leads"
          aria-labelledby="dash-leads-title"
        >
          <div className="dash-panel-head">
            <h2 id="dash-leads-title">Leads</h2>
          </div>

          <div className="dash-toolbar">
            <ErrorBoundary name="Search">
              <LeadSearchBox
                query={searchQuery}
                onSearchChange={setSearchQuery}
              />
            </ErrorBoundary>

            <div className="dash-toolbar-row">
              <ErrorBoundary name="Filter tabs">
                <LeadFilterTabs
                  active={activeFilter}
                  onFilterChange={setActiveFilter}
                />
              </ErrorBoundary>

              <ErrorBoundary name="Sort">
                <LeadSortSelect
                  sortBy={sortBy}
                  onSortChange={setSortBy}
                />
              </ErrorBoundary>
            </div>
          </div>

          <p>
            Showing {paginatedLeads.length} of {displayedLeads.length} leads
          </p>

          <ul className="dash-lead-list">
            {paginatedLeads.length > 0 ? (
              paginatedLeads.map((lead) => (
                <li key={lead.id} className="dash-lead">
                  <ErrorBoundary name={lead.name}>
                    <div className="dash-lead-who">
                      <UserAvatar name={lead.name} size={40} />

                      <div className="dash-lead-name">
                        <strong>{lead.name}</strong>
                        <span>{lead.company}</span>
                      </div>

                      <LeadStatusBadge status={lead.status} />
                    </div>

                    <div className="dash-lead-score">
                      <LeadScoreBar score={lead.score} />
                    </div>

                    <div className="dash-lead-meta">
                      <LeadTags tags={lead.tags} />
                      <ContactButtons
                        phone={lead.phone}
                        email={lead.email}
                      />
                    </div>
                  </ErrorBoundary>
                </li>
              ))
            ) : (
              <li className="dash-lead">
                No leads found.
              </li>
            )}
          </ul>

          <div className="dash-list-footer">
            <ErrorBoundary name="Rows per page">
              <RowsPerPage
                rows={rowsPerPage}
                onRowsChange={setRowsPerPage}
              />
            </ErrorBoundary>

            <ErrorBoundary name="Pagination">
              <Pagination
                page={currentPage}
                totalPages={totalPages}
                onPageChange={setPage}
              />
            </ErrorBoundary>
          </div>
        </section>

        <div className="dash-side">
          <section
            className="dash-panel"
            aria-labelledby="dash-api-title"
          >
            <div className="dash-panel-head">
              <h2 id="dash-api-title">Backend API</h2>

              <span className={`dash-api-pill is-${api.status}`}>
                {api.status === 'online'
                  ? 'Online'
                  : api.status === 'offline'
                    ? 'Offline'
                    : 'Checking'}
              </span>
            </div>

            <p className="dash-api-text">
              {api.status === 'online'
                ? `${api.endpoints ?? 'All'} lead task endpoints are live and documented in Swagger.`
                : api.status === 'offline'
                  ? 'The Django server is not reachable. Start it to try the endpoints.'
                  : 'Checking the Django server...'}
            </p>

            <Link to="/app/api" className="btn btn-primary">
              Open API reference
            </Link>
          </section>

          <section
            className="dash-panel"
            aria-labelledby="dash-followups-title"
          >
            <h2 id="dash-followups-title">Follow-ups</h2>

            <div className="dash-stack">
              {demoFollowUps.map((item) => (
                <ErrorBoundary
                  key={item.leadName}
                  name="Follow-up"
                >
                  <FollowUpReminder
                    leadName={item.leadName}
                    dueDate={item.dueDate}
                  />
                </ErrorBoundary>
              ))}
            </div>
          </section>

          <section
            className="dash-panel"
            aria-labelledby="dash-ai-title"
          >
            <h2 id="dash-ai-title">AI assistant</h2>

            <ErrorBoundary name="AI insight">
              <AiInsightCard
                title="Best time to call"
                insight="Referral leads reply fastest between 10 and 12 in the morning."
                confidence={78}
              />
            </ErrorBoundary>

            <ErrorBoundary name="AI suggestions">
              <AiSuggestionBox
                leadName="Priya Nair"
                suggestions={[
                  'Send the pricing sheet',
                  'Book a demo this week',
                  'Follow up on WhatsApp'
                ]}
              />
            </ErrorBoundary>

            <div className="dash-chat">
              <ErrorBoundary name="AI chat">
                <AiChatBubble
                  sender="user"
                  text="Which leads should I call today?"
                />

                <AiChatBubble
                  sender="ai"
                  text="Start with Ravi and Priya. Both are hot and asked about pricing."
                />

                <AiTypingIndicator />
              </ErrorBoundary>
            </div>

            <ErrorBoundary name="Quick prompts">
              <AiQuickPrompts
                prompts={[
                  'Summarise my day',
                  'Draft a follow-up',
                  'Who is hottest?'
                ]}
              />
            </ErrorBoundary>
          </section>
        </div>
      </div>
    </div>
  )
}

export default DashboardPage
