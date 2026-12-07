import { useId, useRef, useState } from 'react'
import LoadingSpinner from '../LoadingSpinner.jsx'
import ErrorMessage from '../ErrorMessage.jsx'
import { toApiError } from '../../api/apiErrors.js'

import '../LoadingSpinner.css'
import './ImportLeadsDialog.css'

const MAX_FILE_SIZE = 1024 * 1024

const CSV_HEADER = 'name,email,phone,company,source,city,budget'

const SAMPLE_CSV = [
  CSV_HEADER,
  'Sample Lead One,lead1@example.com,9000000001,ABC Technologies,Website,Hyderabad,50000',
  'Sample Lead Two,lead2@example.com,9000000002,XYZ Solutions,Referral,Bangalore,75000',
].join('\r\n')

// Download sample CSV file.
function downloadSampleCsv() {
  const blob = new Blob([SAMPLE_CSV], {
    type: 'text/csv;charset=utf-8;',
  })

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = url
  link.download = 'sample-leads.csv'

  document.body.appendChild(link)
  link.click()
  link.remove()

  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// Validate selected CSV file.
function validateFile(file) {
  if (!file) {
    return 'Please select a CSV file.'
  }

  if (!file.name.toLowerCase().endsWith('.csv')) {
    return 'Only CSV files are allowed.'
  }

  if (file.size === 0) {
    return 'The selected CSV file is empty.'
  }

  if (file.size > MAX_FILE_SIZE) {
    return 'File size must not exceed 1 MB.'
  }

  return ''
}

// Convert backend field names into readable labels.
function formatFieldName(field) {
  if (
    field === 'detail' ||
    field === 'non_field_errors'
  ) {
    return ''
  }

  const label = field.replace(/_/g, ' ')

  return label.charAt(0).toUpperCase() + label.slice(1)
}

// Convert nested Django validation errors into readable text.
function formatValidationErrors(value) {
  if (typeof value === 'string') {
    return value
  }

  if (Array.isArray(value)) {
    return value
      .map(formatValidationErrors)
      .filter(Boolean)
      .join('; ')
  }

  if (value && typeof value === 'object') {
    return Object.entries(value)
      .map(([field, messages]) => {
        const label = formatFieldName(field)
        const message = formatValidationErrors(messages)

        if (!message) return ''

        return label
          ? `${label}: ${message}`
          : message
      })
      .filter(Boolean)
      .join('; ')
  }

  return value == null ? '' : String(value)
}

// Format individual CSV row errors.
function formatRowError(item) {
  if (typeof item === 'string') {
    return item
  }

  if (!item || typeof item !== 'object') {
    return 'Unknown validation error.'
  }

  return (
    formatValidationErrors(item.errors) ||
    formatValidationErrors(item.message) ||
    formatValidationErrors(item.detail) ||
    'Unable to import this row.'
  )
}

// Extract API failures using the shared error utility.
function getImportErrorMessage(error) {
  const apiError = toApiError(error)
  const data = error?.response?.data

  // Preserve local validation and response format errors.
  if (!error?.response && !error?.request) {
    return (
      error?.message ||
      apiError.message ||
      'Unable to import leads. Please try again.'
    )
  }

  // Handle unexpected text or HTML responses.
  if (typeof data === 'string' && data.trim()) {
    return data.trim().startsWith('<')
      ? 'The server returned an unexpected response.'
      : data
  }

  // Preserve detailed backend error messages.
  if (
    typeof data?.detail === 'string' &&
    data.detail.trim()
  ) {
    return apiError.message
  }

  if (data && typeof data === 'object') {
    const message =
      formatValidationErrors(data.detail) ||
      formatValidationErrors(data.message) ||
      formatValidationErrors(data.errors) ||
      formatValidationErrors(apiError.fields) ||
      (Array.isArray(data)
        ? formatValidationErrors(data)
        : '')

    if (message) {
      return message
    }
  }

  return (
    apiError.message ||
    error?.message ||
    'Unable to import leads. Please try again.'
  )
}

export default function ImportLeadsDialog({
  onImport,
  onCancel,
  apiAvailable = false,
}) {
  const inputId = useId()
  const titleId = useId()
  const rowErrorsTitleId = useId()

  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const [errorType, setErrorType] = useState('')
  const [importing, setImporting] = useState(false)
  const [result, setResult] = useState(null)

  const importLock = useRef(false)

  const canImport =
    apiAvailable && typeof onImport === 'function'

  // Handle CSV file selection.
  const handleFileChange = (event) => {
    if (importLock.current) return

    const selectedFile = event.target.files?.[0]

    setError('')
    setErrorType('')
    setResult(null)
    setFile(null)

    if (!selectedFile) return

    const validationError = validateFile(selectedFile)

    if (validationError) {
      setError(validationError)
      setErrorType('validation')
      event.target.value = ''
      return
    }

    setFile(selectedFile)
  }

  // Submit CSV import request.
  const handleImport = async (
    event,
    isRetry = false
  ) => {
    event?.preventDefault()

    if (
      !canImport ||
      importLock.current ||
      importing ||
      result
    ) {
      return
    }

    if (errorType === 'api' && !isRetry) {
      return
    }

    const validationError = validateFile(file)

    if (validationError) {
      setError(validationError)
      setErrorType('validation')
      return
    }

    importLock.current = true

    setImporting(true)
    setError('')
    setErrorType('')

    try {
      const response = await onImport(file)

      if (
        !response ||
        typeof response.created !== 'number' ||
        typeof response.skipped !== 'number' ||
        !Array.isArray(response.errors)
      ) {
        throw new Error('Unexpected CSV import response.')
      }

      setResult(response)
    } catch (err) {
      setError(getImportErrorMessage(err))
      setErrorType('api')
    } finally {
      importLock.current = false
      setImporting(false)
    }
  }

  // Retry failed import request.
  const handleRetry = () => {
    if (
      !canImport ||
      !file ||
      importing ||
      importLock.current ||
      result ||
      errorType !== 'api'
    ) {
      return
    }

    const confirmed = window.confirm(
      'The previous import may have reached the server. ' +
        'Retrying could create duplicate leads. ' +
        'Do you want to continue?'
    )

    if (confirmed) {
      handleImport(undefined, true)
    }
  }

  // Close import dialog.
  const handleClose = () => {
    if (
      !importing &&
      !importLock.current &&
      typeof onCancel === 'function'
    ) {
      onCancel()
    }
  }

  const rowErrors = Array.isArray(result?.errors)
    ? result.errors
    : []

  return (
    <div
      className="lead-dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          handleClose()
        }
      }}
    >
      <section
        className="lead-dialog import-leads-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-busy={importing}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            handleClose()
          }
        }}
      >
        {/* Dialog Header */}

        <header className="lead-dialog-header">
          <div>
            <span className="leads-kicker">
              BULK LEAD MANAGEMENT
            </span>

            <h2 id={titleId}>Import Leads</h2>
          </div>

          <button
            className="lead-close"
            type="button"
            onClick={handleClose}
            disabled={importing}
            aria-label="Close import dialog"
          >
            &times;
          </button>
        </header>

        <form onSubmit={handleImport} noValidate>
          <p className="import-leads-description">
            Upload a CSV file to create multiple leads
            at once.
          </p>

          {/* API Availability Notice */}

          {!canImport && (
            <div
              className="import-api-notice"
              role="status"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" />
                <path d="M12 11v5" />
                <path d="M12 7h.01" />
              </svg>

              <div>
                <strong>
                  CSV import integration pending
                </strong>

                <p>
                  You can download the sample CSV and
                  select a file. Uploading will be
                  enabled once the backend integration
                  is complete.
                </p>
              </div>
            </div>
          )}

          {!result && (
            <>
              {/* CSV Upload Area */}

              <div className="import-leads-upload">
                <svg
                  width="42"
                  height="42"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 16V4" />
                  <path d="m7 9 5-5 5 5" />
                  <path d="M4 16v4h16v-4" />
                </svg>

                <label htmlFor={inputId}>
                  Choose a CSV file
                </label>

                <p>
                  Maximum 1 MB and up to 500 data rows
                </p>

                <input
                  id={inputId}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileChange}
                  disabled={importing}
                  aria-invalid={
                    errorType === 'validation'
                  }
                  autoFocus
                />

                {file && (
                  <div className="import-leads-selected-file">
                    <strong>{file.name}</strong>

                    <span>
                      {(file.size / 1024).toFixed(2)} KB
                    </span>
                  </div>
                )}
              </div>

              {/* Sample CSV Download */}

              <button
                className="import-leads-sample"
                type="button"
                onClick={downloadSampleCsv}
                disabled={importing}
              >
                Download sample CSV
              </button>

              {/* CSV Format Instructions */}

              <div className="import-leads-instructions">
                <h3>CSV format requirements</h3>

                <code>{CSV_HEADER}</code>

                <ul>
                  <li>
                    Name is required for every lead.
                  </li>

                  <li>
                    Use the provided CSV column headers.
                  </li>

                  <li>
                    Maximum file size is 1 MB.
                  </li>

                  <li>
                    Maximum 500 data rows per import.
                  </li>

                  <li>
                    Use valid email and phone values.
                  </li>

                  <li>
                    Duplicate email addresses will
                    be skipped.
                  </li>
                </ul>
              </div>
            </>
          )}

          {/* Error Handling */}

          {error && (
            <div className="import-leads-error">
              {errorType === 'validation' ? (
                <div
                  className="import-validation-error"
                  role="alert"
                >
                  <strong>Invalid file</strong>
                  <p>{error}</p>
                </div>
              ) : (
                <>
                  <div className="import-shared-error">
                    <ErrorMessage
                      message={error}
                      onRetry={handleRetry}
                    />
                  </div>

                  {errorType === 'api' && file && (
                    <p className="import-retry-notice">
                      Check whether any leads were
                      created before retrying the
                      import.
                    </p>
                  )}
                </>
              )}
            </div>
          )}

          {/* Loading State */}

          {importing && (
            <div role="status">
              <LoadingSpinner
                message="Importing leads..."
              />
            </div>
          )}

          {/* Import Results */}

          {result && (
            <div
              className="import-leads-results"
              aria-live="polite"
            >
              <h3>Import results</h3>

              <div className="import-leads-summary">
                <div className="import-result-created">
                  <strong>
                    {result.created}
                  </strong>

                  <span>Created</span>
                </div>

                <div className="import-result-skipped">
                  <strong>
                    {result.skipped}
                  </strong>

                  <span>Skipped</span>
                </div>

                <div className="import-result-errors">
                  <strong>
                    {rowErrors.length}
                  </strong>

                  <span>Reported errors</span>
                </div>
              </div>

              {/* Import Summary Message */}

              {result.created > 0 && rowErrors.length === 0 && (
                <p>
                  Leads imported successfully.
                </p>
              )}

              {result.created > 0 && rowErrors.length > 0 && (
                <p>
                  Valid leads were imported successfully.
                  Review the reported row errors below.
                </p>
              )}

              {result.created === 0 && rowErrors.length > 0 && (
                <p>
                  No leads were created.
                  Correct the reported errors and
                  import the file again.
                </p>
              )}

              {result.created === 0 && rowErrors.length === 0 && (
                <p>
                  No leads were found to import.
                </p>
              )}

              {/* Row-Level Errors Table */}

              {rowErrors.length > 0 && (
                <div className="import-leads-row-errors">
                  <h4 id={rowErrorsTitleId}>
                    Row errors
                  </h4>

                  <p className="import-row-errors-description">
                    Review the following CSV rows and
                    correct their validation errors.
                  </p>

                  <div
                    className="import-row-errors-table-wrapper"
                    role="region"
                    aria-labelledby={rowErrorsTitleId}
                    tabIndex={0}
                  >
                    <table
                      className="import-row-errors-table"
                      aria-labelledby={rowErrorsTitleId}
                    >
                      <thead>
                        <tr>
                          <th scope="col">
                            Row number
                          </th>

                          <th scope="col">
                            Error message
                          </th>
                        </tr>
                      </thead>

                      <tbody>
                        {rowErrors.map((item, index) => (
                          <tr
                            key={`${item?.row ?? 'unknown'}-${index}`}
                          >
                            <td className="import-error-row-number">
                              {item?.row != null
                                ? item.row
                                : 'Unknown'}
                            </td>

                            <td className="import-error-row-message">
                              {formatRowError(item)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Dialog Footer */}

          <footer className="lead-dialog-actions">
            <button
              className="btn btn-ghost"
              type="button"
              onClick={handleClose}
              disabled={importing}
            >
              {result ? 'Close' : 'Cancel'}
            </button>

            {!result && (
              <button
                className="btn btn-primary"
                type="submit"
                disabled={
                  !canImport ||
                  !file ||
                  importing ||
                  errorType === 'api'
                }
                title={
                  !canImport
                    ? 'Backend integration pending'
                    : undefined
                }
              >
                {importing
                  ? 'Importing...'
                  : 'Import Leads'}
              </button>
            )}
          </footer>
        </form>
      </section>
    </div>
  )
}