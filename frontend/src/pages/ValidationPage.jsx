
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'

import { getLead } from '../api/leadsService.js'

import {
  getValidation,
  createValidation,
  updateValidation,
} from '../api/validationService.js'

import ValidationResearchForm from '../components/validation/ValidationResearchForm.jsx'
import CompanyProfileFields from '../components/validation/CompanyProfileFields.jsx'
import ResearchNotes from '../components/validation/ResearchNotes.jsx'
import ValidationStatus from '../components/validation/ValidationStatus.jsx'

import './ValidationPage.css'

const initialFormData = {
  linkedin_url: '',
  company_website: '',
  job_title: '',
  industry: '',
  company: {
    companyName: '',
    companyLocation: '',
    companySize: '',
    companyDescription: '',
  },
  research_summary: '',
  status: 'Pending',
}

function ValidationPage() {
  const { leadId } = useParams()
  const navigate = useNavigate()

  const [lead, setLead] = useState(null)
  const [formData, setFormData] = useState(initialFormData)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  // Load selected lead and its validation information
  useEffect(() => {
    let active = true

    async function loadPage() {
      try {
        setLoading(true)
        setError('')
        setMessage('')
        setSaved(false)

        const [leadResult, validationResult] = await Promise.all([
          getLead(leadId),
          getValidation(leadId),
        ])

        if (!leadResult) {
          throw new Error('Lead not found.')
        }

        if (active) {
          setLead(leadResult)

          if (validationResult) {
            setFormData({
              ...initialFormData,
              ...validationResult,
              company: {
                ...initialFormData.company,
                ...(validationResult.company || {}),
              },
            })

            setSaved(true)
          } else {
            setFormData({
              ...initialFormData,
              company: {
                ...initialFormData.company,
                companyName: leadResult.company || '',
              },
            })
          }
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Unable to load lead details.')
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadPage()

    return () => {
      active = false
    }
  }, [leadId])

  // Update research information
  const handleResearchChange = (updatedValues) => {
    setFormData((previous) => ({
      ...previous,
      ...updatedValues,
    }))

    setSaved(false)
    setMessage('')
  }

  // Update company information
  const handleCompanyChange = (updatedCompany) => {
    setFormData((previous) => ({
      ...previous,
      company: updatedCompany,
    }))

    setSaved(false)
    setMessage('')
  }

  // Update research notes
  const handleNotesChange = (value) => {
    setFormData((previous) => ({
      ...previous,
      research_summary: value,
    }))

    setSaved(false)
    setMessage('')
  }

  // Update validation status
  const handleStatusChange = (value) => {
    setFormData((previous) => ({
      ...previous,
      status: value,
    }))

    setSaved(false)
    setMessage('')
  }

  // Save validation information
  const handleSave = async (event) => {
    event.preventDefault()

    try {
      setSaving(true)
      setError('')
      setMessage('')

      const existing = await getValidation(leadId)

      if (existing) {
        await updateValidation(leadId, formData)
      } else {
        await createValidation(leadId, formData)
      }

      setSaved(true)
      setMessage('Validation details saved successfully.')
    } catch (err) {
      setSaved(false)
      setError(err.message || 'Unable to save validation details.')
    } finally {
      setSaving(false)
    }
  }

  // Move selected lead to Contact
  const handleMoveToContact = () => {
    navigate(`/app/contact/${encodeURIComponent(leadId)}`)
  }

  if (loading) {
    return (
      <div className="validation-page">
        Loading lead and validation details...
      </div>
    )
  }

  if (!lead) {
    return (
      <main className="validation-page">
        <div className="validation-message error">
          {error || 'Lead not found.'}
        </div>

        <button
          type="button"
          onClick={() => navigate('/app/leads')}
        >
          Back to Leads
        </button>
      </main>
    )
  }

  return (
    <main className="validation-page">

      {/* Page heading */}
      <div className="validation-page-header">
        <div>
          <h1>Lead Validation</h1>

          <p>
            Research and verify the lead's professional information.
          </p>

          <span className="validation-lead-id">
            Lead ID: {leadId}
          </span>
        </div>
      </div>

      {/* Selected lead information */}
      <section className="validation-lead-card">
        <h2>Selected Lead</h2>

        <div className="validation-lead-details">
          <div>
            <span>Name</span>
            <strong>{lead.name || 'Not available'}</strong>
          </div>

          <div>
            <span>Email</span>
            <strong>{lead.email || 'Not available'}</strong>
          </div>

          <div>
            <span>Phone</span>
            <strong>{lead.phone || 'Not available'}</strong>
          </div>

          <div>
            <span>Company</span>
            <strong>{lead.company || 'Not available'}</strong>
          </div>
        </div> 
      </section>

      {/* Error and success messages */}
      {error && (
        <div className="validation-message error" role="alert">
          {error}
        </div>
      )}

      {message && (
        <div className="validation-message success" role="status">
          {message}
        </div>
      )}

      {/* Validation form */}
      <form onSubmit={handleSave}>

        <ValidationResearchForm
          values={formData}
          onChange={handleResearchChange}
        />

        <CompanyProfileFields
          company={formData.company}
          onChange={handleCompanyChange}
        />

        <ResearchNotes
          value={formData.research_summary}
          onChange={handleNotesChange}
        />

        <ValidationStatus
          status={formData.status}
          onChange={handleStatusChange}
        />

        {/* Form actions */}
        <div className="validation-actions">

          <button
            type="submit"
            disabled={saving}
          >
            {saving ? 'Saving...' : 'Save Validation'}
          </button>

          {saved && formData.status === 'Completed' && (
            <button
              type="button"
              className="move-to-contact-button"
              onClick={handleMoveToContact}
            >
              Move to Contact →
            </button>
          )}

        </div>
      </form>
    </main>
  )
}

export default ValidationPage
