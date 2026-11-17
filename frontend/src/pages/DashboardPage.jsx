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

// The dashboard is built from the team's shared components with sample data.
// The search/filter/sort controls are UI-only until they are wired to the API.
function DashboardPage() {
  const { user } = useAuth()
  const { api } = useOutletContext()

  return (
    <div className="dash">
      <div className="dash-heading">
        <h1>Good to see you, {user?.name?.split(' ')[0] ?? 'there'}</h1>
        <p>Here is what is happening with your leads. All numbers below are sample data.</p>
      </div>

      <ErrorBoundary name="Lead stats">
        <LeadStatsCards total={demoStats.total} hot={demoStats.hot} converted={demoStats.converted} />
      </ErrorBoundary>

      <div className="dash-grid">
        <section className="dash-panel dash-leads" aria-labelledby="dash-leads-title">
          <div className="dash-panel-head">
            <h2 id="dash-leads-title">Leads</h2>
          </div>

          <div className="dash-toolbar">
            <ErrorBoundary name="Search">
              <LeadSearchBox />
            </ErrorBoundary>
            <div className="dash-toolbar-row">
              <ErrorBoundary name="Filter tabs">
                <LeadFilterTabs />
              </ErrorBoundary>
              <ErrorBoundary name="Sort">
                <LeadSortSelect />
              </ErrorBoundary>
            </div>
          </div>

          <ul className="dash-lead-list">
            {demoLeads.map((lead) => (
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
                    <ContactButtons phone={lead.phone} email={lead.email} />
                  </div>
                </ErrorBoundary>
              </li>
            ))}
          </ul>

          <div className="dash-list-footer">
            <ErrorBoundary name="Rows per page">
              <RowsPerPage />
            </ErrorBoundary>
            <ErrorBoundary name="Pagination">
              <Pagination totalPages={5} />
            </ErrorBoundary>
          </div>
        </section>

        <div className="dash-side">
          <section className="dash-panel" aria-labelledby="dash-api-title">
            <div className="dash-panel-head">
              <h2 id="dash-api-title">Backend API</h2>
              <span className={`dash-api-pill is-${api.status}`}>
                {api.status === 'online' ? 'Online' : api.status === 'offline' ? 'Offline' : 'Checking'}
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

          <section className="dash-panel" aria-labelledby="dash-followups-title">
            <h2 id="dash-followups-title">Follow-ups</h2>
            <div className="dash-stack">
              {demoFollowUps.map((item) => (
                <ErrorBoundary key={item.leadName} name="Follow-up">
                  <FollowUpReminder leadName={item.leadName} dueDate={item.dueDate} />
                </ErrorBoundary>
              ))}
            </div>
          </section>

          <section className="dash-panel" aria-labelledby="dash-ai-title">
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
                suggestions={['Send the pricing sheet', 'Book a demo this week', 'Follow up on WhatsApp']}
              />
            </ErrorBoundary>
            <div className="dash-chat">
              <ErrorBoundary name="AI chat">
                <AiChatBubble sender="user" text="Which leads should I call today?" />
                <AiChatBubble sender="ai" text="Start with Ravi and Priya. Both are hot and asked about pricing." />
                <AiTypingIndicator />
              </ErrorBoundary>
            </div>
            <ErrorBoundary name="Quick prompts">
              <AiQuickPrompts prompts={['Summarise my day', 'Draft a follow-up', 'Who is hottest?']} />
            </ErrorBoundary>
          </section>
        </div>
      </div>
    </div>
  )
}

export default DashboardPage
