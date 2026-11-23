
import './DashboardPage.css'
import { Link } from 'react-router-dom'

import AiChatBubble from '../../components/AiChatBubble.jsx'
import AiInsightCard from '../../components/AiInsightCard.jsx'
import AiQuickPrompts from '../../components/AiQuickPrompts.jsx'
import AiSuggestionBox from '../../components/AiSuggestionBox.jsx'
import AiTypingIndicator from '../../components/AiTypingIndicator.jsx'
import ContactButtons from '../../components/ContactButtons.jsx'
import FollowUpReminder from '../../components/FollowUpReminder.jsx'
import LeadFilterTabs from '../../components/LeadFilterTabs.jsx'
import LeadScoreBar from '../../components/LeadScoreBar.jsx'
import LeadSearchBox from '../../components/LeadSearchBox.jsx'
import LeadSortSelect from '../../components/LeadSortSelect.jsx'
import LeadStatsCards from '../../components/LeadStatsCards.jsx'
import LeadStatusBadge from '../../components/LeadStatusBadge.jsx'
import LeadTags from '../../components/LeadTags.jsx'
import Pagination from '../../components/Pagination.jsx'
import RowsPerPage from '../../components/RowsPerPage.jsx'
import UserAvatar from '../../components/UserAvatar.jsx'

import { demoFollowUps } from '../../data/demoLeads.js'
import ErrorBoundary from '../../shared/ErrorBoundary.jsx'

function Dashboard({
  api,
  stats,
  searchQuery,
  activeFilter,
  sortBy,
  page,
  rowsPerPage,
  displayedLeads,
  paginatedLeads,
  totalPages,
  onSearchChange,
  onFilterChange,
  onSortChange,
  onPageChange,
  onRowsChange,
}) {
  const hasNoLeads = stats.total === 0

  return (
    <>
      {/* Lead statistics */}
      <ErrorBoundary name="Lead stats">
        <LeadStatsCards
          total={stats.total}
          hot={stats.hot}
          converted={stats.converted}
        />
      </ErrorBoundary>

      <div className="dash-grid">
        {/* Leads section */}
        <section
          className="dash-panel dash-leads"
          aria-labelledby="dash-leads-title"
        >
          <div className="dash-panel-head">
            <h2 id="dash-leads-title">Leads</h2>
          </div>

          {/* Search */}
          <div className="dash-toolbar">
            <ErrorBoundary name="Search">
              <LeadSearchBox
                query={searchQuery}
                onSearchChange={onSearchChange}
              />
            </ErrorBoundary>

            {/* Filter and sort */}
            <div className="dash-toolbar-row">
              <ErrorBoundary name="Filter tabs">
                <LeadFilterTabs
                  active={activeFilter}
                  onFilterChange={onFilterChange}
                />
              </ErrorBoundary>

              <ErrorBoundary name="Sort">
                <LeadSortSelect
                  sortBy={sortBy}
                  onSortChange={onSortChange}
                />
              </ErrorBoundary>
            </div>
          </div>

          <p>
            Showing {paginatedLeads.length} of {displayedLeads.length} leads
          </p>

          {/* Lead list */}
          <ul className="dash-lead-list">
            {paginatedLeads.length > 0 ? (
              paginatedLeads.map((lead) => (
                <li key={lead.id} className="dash-lead">
                  <ErrorBoundary name={lead.name}>
                    <div className="dash-lead-who">
                      <UserAvatar
                        name={lead.name}
                        size={40}
                      />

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
              <li className="dash-lead dash-empty-state">
                {hasNoLeads ? (
                  <div>
                    <h3>No leads available yet</h3>
                    <p>
                      Add your first lead to get started.
                    </p>

                    <Link
                      to="/app/leads"
                      className="btn btn-primary"
                    >
                      Add your first lead
                    </Link>
                  </div>
                ) : (
                  <div>
                    <h3>No matching leads found</h3>
                    <p>
                      Try changing your search or filter.
                    </p>
                  </div>
                )}
              </li>
            )}
          </ul>

          {/* Pagination */}
          {!hasNoLeads && displayedLeads.length > 0 && (
            <div className="dash-list-footer">
              <ErrorBoundary name="Rows per page">
                <RowsPerPage
                  rows={rowsPerPage}
                  onRowsChange={onRowsChange}
                />
              </ErrorBoundary>

              <ErrorBoundary name="Pagination">
                <Pagination
                  page={page}
                  totalPages={totalPages}
                  onPageChange={onPageChange}
                />
              </ErrorBoundary>
            </div>
          )}
        </section>

        {/* Dashboard sidebar */}
        <div className="dash-side">
          {/* Backend API */}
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

            <Link
              to="/app/api"
              className="btn btn-primary"
            >
              Open API reference
            </Link>
          </section>

          {/* Follow-ups */}
          <section
            className="dash-panel"
            aria-labelledby="dash-followups-title"
          >
            <h2 id="dash-followups-title">Follow-ups</h2>

            <div className="dash-stack">
              {demoFollowUps.length > 0 ? (
                demoFollowUps.map((item) => (
                  <ErrorBoundary
                    key={item.leadName}
                    name="Follow-up"
                  >
                    <FollowUpReminder
                      leadName={item.leadName}
                      dueDate={item.dueDate}
                    />
                  </ErrorBoundary>
                ))
              ) : (
                <p>No upcoming follow-ups.</p>
              )}
            </div>
          </section>

          {/* AI assistant */}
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
                  'Follow up on WhatsApp',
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
                  'Who is hottest?',
                ]}
              />
            </ErrorBoundary>
          </section>
        </div>
      </div>
    </>
  )
}

export default Dashboard
