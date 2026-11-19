import { Suspense, lazy } from 'react'
import { Route, Routes } from 'react-router-dom'

import RequireAuth from './auth/RequireAuth.jsx'
import LoadingSpinner from './components/LoadingSpinner.jsx'
import AppLayout from './layouts/AppLayout.jsx'

import DashboardContainer from './features/dashboard/DashboardContainer.jsx'

import LeadsPage from './pages/LeadsPage.jsx'
import LandingPage from './pages/LandingPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import ProfilePage from './pages/ProfilePage.jsx';

// Swagger UI is large, so it is only downloaded when the API page is opened.
const ApiDocsPage = lazy(() => import('./pages/ApiDocsPage.jsx'))

function App() {
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />

      {/* Protected routes */}
      <Route element={<RequireAuth />}>
        <Route path="/app" element={<AppLayout />}>
          <Route index element={<DashboardContainer />} />

          <Route path="leads" element={<LeadsPage />} />
          <Route path="profile" element={<ProfilePage />} />

          <Route
            path="api"
            element={
              <Suspense
                fallback={
                  <LoadingSpinner message="Loading API reference..." />
                }
              >
                <ApiDocsPage />
              </Suspense>
            }
          />
        </Route>
      </Route>

      {/* Fallback */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

export default App