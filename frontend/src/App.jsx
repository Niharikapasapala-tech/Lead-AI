
import { Suspense, lazy } from 'react'
import { Route, Routes } from 'react-router-dom'

import RequireAuth from './auth/RequireAuth.jsx'
import LoadingSpinner from './components/LoadingSpinner.jsx'
import AppLayout from './layouts/AppLayout.jsx'

import DashboardContainer from './features/dashboard/DashboardContainer.jsx'

import LeadsPage from './pages/LeadsPage.jsx'
import LeadDetails from './components/leads/LeadDetails.jsx'

import ContactPage from './pages/ContactPage.jsx'
import ValidationPage from './pages/ValidationPage.jsx'
import LandingPage from './pages/LandingPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import CallbacksPage from './pages/CallbacksPage'
import ClosingPage from './pages/ClosingPage'
import ProfilePage from './pages/ProfilePageUI.jsx'
import ChatPage from './pages/ChatPage.jsx'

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

          {/* Leads */}
          <Route path="leads" element={<LeadsPage />} />
          <Route path="leads/:leadId" element={<LeadDetails />} />

          {/* Other pages */}
          <Route path="contact" element={<ContactPage />} />
          <Route path="contact/:leadId" element={<ContactPage />} />
          <Route path="validation/:leadId" element={<ValidationPage />} />
          <Route path="callbacks" element={<CallbacksPage />} />
          <Route path="closing" element={<ClosingPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="chat" element={<ChatPage />} />

          {/* API documentation */}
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
