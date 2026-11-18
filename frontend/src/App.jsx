import { Suspense, lazy } from 'react'
import { Route, Routes } from 'react-router-dom'
import RequireAuth from './auth/RequireAuth.jsx'
import LoadingSpinner from './components/LoadingSpinner.jsx'
import AppLayout from './layouts/AppLayout.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import LeadsPage from './pages/LeadsPage.jsx'
import ContactPage from './pages/ContactPage.jsx'
import LandingPage from './pages/LandingPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'

// Swagger UI is large, so it is only downloaded when the API page is opened.
const ApiDocsPage = lazy(() => import('./pages/ApiDocsPage.jsx'))

// Routes
//   /              public landing page
//   /login         demo login
//   /app           dashboard (signed-in only)
//   /app/api       Swagger API reference (signed-in only)
function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />

      <Route element={<RequireAuth />}>
        <Route path="/app" element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="leads" element={<LeadsPage />} />
          <Route path="contact" element={<ContactPage />} />
          <Route
            path="api"
            element={
              <Suspense fallback={<LoadingSpinner message="Loading API reference..." />}>
                <ApiDocsPage />
              </Suspense>
            }
          />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

export default App
