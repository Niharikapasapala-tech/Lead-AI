import { Link } from 'react-router-dom'
import { useAuth } from '../auth/auth-context.js'
import AppFooter from '../components/AppFooter.jsx'
import AiChatBubble from '../components/AiChatBubble.jsx'
import LeadScoreBar from '../components/LeadScoreBar.jsx'
import LeadStatusBadge from '../components/LeadStatusBadge.jsx'
import './LandingPage.css'

const FEATURES = [
  {
    title: 'Capture every lead',
    body: 'Add leads from forms, CSV files and referrals. Phone numbers, emails and cities are cleaned automatically.',
  },
  {
    title: 'Know who to call first',
    body: 'Each lead gets a score and a hot, warm or cold label, so the team works on the right people first.',
  },
  {
    title: 'Let AI draft the next step',
    body: 'Spot intent and urgency in messages, get suggested actions and draft replies in one click.',
  },
]

function LandingPage() {
  const { isAuthenticated } = useAuth()
  const ctaTarget = isAuthenticated ? '/app' : '/login'
  const ctaLabel = isAuthenticated ? 'Open dashboard' : 'Log in'

  return (
    <div className="landing">
      <header className="landing-nav">
        <div className="landing-brand">
          <span className="landing-brand-mark" aria-hidden="true">L</span>
          Lead AI
        </div>
        <Link to={ctaTarget} className="btn btn-primary">
          {ctaLabel}
        </Link>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-hero-copy">
            <p className="landing-eyebrow">Lead management with AI</p>
            <h1>Turn enquiries into customers, faster.</h1>
            <p className="landing-lede">
              Lead AI keeps every enquiry in one place, scores it, and tells your team what to do next.
            </p>
            <div className="landing-actions">
              <Link to={ctaTarget} className="btn btn-primary btn-lg">
                {isAuthenticated ? 'Open dashboard' : 'Try the demo'}
              </Link>
              <a href="#features" className="btn btn-ghost btn-lg">
                See features
              </a>
            </div>
          </div>

          <div className="landing-preview" aria-hidden="true">
            <div className="landing-preview-lead">
              <div>
                <strong>Priya Nair</strong>
                <span>Bluewave Tech</span>
              </div>
              <LeadStatusBadge status="Hot" />
            </div>
            <LeadScoreBar score={74} />
            <AiChatBubble sender="ai" text="Priya asked about pricing twice. Send the quote today." />
          </div>
        </section>

        <section id="features" className="landing-features">
          {FEATURES.map((feature) => (
            <article key={feature.title} className="landing-feature">
              <h2>{feature.title}</h2>
              <p>{feature.body}</p>
            </article>
          ))}
        </section>

        <section className="landing-progress">
          <h2>Ready to see your leads?</h2>
          <p>The dashboard and the full API reference are one click away.</p>
          <Link to={ctaTarget} className="btn btn-primary">
            {ctaLabel}
          </Link>
        </section>
      </main>

      <AppFooter />
    </div>
  )
}

export default LandingPage
