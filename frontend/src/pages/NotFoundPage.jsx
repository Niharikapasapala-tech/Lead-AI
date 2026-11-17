import { Link } from 'react-router-dom'
import './LoginPage.css'

function NotFoundPage() {
  return (
    <div className="login-page">
      <div className="login-page-card">
        <h1>Page not found</h1>
        <p className="login-page-sub">The page you are looking for doesn&apos;t exist.</p>
        <Link to="/" className="btn btn-primary">
          Go to home
        </Link>
      </div>
    </div>
  )
}

export default NotFoundPage
