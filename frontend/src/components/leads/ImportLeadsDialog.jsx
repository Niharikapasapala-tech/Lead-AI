
import { useId, useState } from 'react'
import LoadingSpinner from '../LoadingSpinner.jsx'
import ErrorMessage from '../ErrorMessage.jsx'
import '../LoadingSpinner.css'
import './ImportLeadsDialog.css'

const MAX_FILE_SIZE = 1024 * 1024

const CSV_HEADER = 'name,email,phone,company,source,city,budget'

const SAMPLE_CSV = [
  CSV_HEADER,
  'Sample Lead One,lead1@example.com,9000000001,ABC Technologies,Website,Hyderabad,50000',
  'Sample Lead Two,lead2@example.com,9000000002,XYZ Solutions,Referral,Bangalore,75000',
].join('\r\n')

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

export default function ImportLeadsDialog({
  onImport,
  onCancel,
}) {
  const inputId = useId()
  const titleId = useId()

  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const [importing, setImporting] = useState(false)
  const [result, setResult] = useState(null)

  const handleFileChange = (event) => {
    const selectedFile = event.target.files?.[0]

    setError('')
    setResult(null)
    setFile(null)

    if (!selectedFile) return

    const validationError = validateFile(selectedFile)

    if (validationError) {
      setError(validationError)
      event.target.value = ''
      return
    }

    setFile(selectedFile)
  }

  const handleImport = async (event) => {
    event.preventDefault()

    if (importing || result) return

    const validationError = validateFile(file)

    if (validationError) {
      setError(validationError)
      return
    }

    if (typeof onImport !== 'function') {
      setError('CSV import is not connected yet.')
      return
    }

    setImporting(true)
    setError('')

    try {
      const response = await onImport(file)

      if (!response || typeof response !== 'object') {
        throw new Error('Unexpected import response.')
      }

      setResult(response)
    } catch (error) {
      setError(
        error?.message || 'Unable to import leads. Please try again.'
      )
    } finally {
      setImporting(false)
    }
  }

  const handleClose = () => {
    if (!importing) {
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
            Upload a CSV file to create multiple leads at once.
          </p>

          {!result && (
            <>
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

                <p>Maximum 1 MB and up to 500 data rows</p>

                <input
                  id={inputId}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileChange}
                  disabled={importing}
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

              <button
                className="import-leads-sample"
                type="button"
                onClick={downloadSampleCsv}
                disabled={importing}
              >
                Download sample CSV
              </button>

              <div className="import-leads-instructions">
                <h3>CSV format requirements</h3>

                <code>{CSV_HEADER}</code>

                <ul>
                  <li>Name is required for every lead.</li>
                  <li>Use the provided CSV column headers.</li>
                  <li>Maximum file size is 1 MB.</li>
                  <li>Maximum 500 data rows per import.</li>
                  <li>Use valid email and phone values.</li>
                </ul>
              </div>
            </>
          )}

          {error && (
            <div role="alert" className="import-leads-error">
              <ErrorMessage message={error} />
            </div>
          )}

          {importing && (
            <div role="status">
              <LoadingSpinner message="Importing leads..." />
            </div>
          )}

          {result && (
            <div
              className="import-leads-results"
              aria-live="polite"
            >
              <h3>Import results</h3>

              <div className="import-leads-summary">
                <div className="import-result-created">
                  <strong>{result.created ?? '—'}</strong>
                  <span>Created</span>
                </div>

                <div className="import-result-skipped">
                  <strong>{result.skipped ?? '—'}</strong>
                  <span>Skipped</span>
                </div>

                <div className="import-result-errors">
                  <strong>{rowErrors.length}</strong>
                  <span>Reported errors</span>
                </div>
              </div>

              {rowErrors.length > 0 && (
                <div className="import-leads-row-errors">
                  <h4>Row errors</h4>

                  <ul>
                    {rowErrors.map((item, index) => (
                      <li key={index}>
                        <strong>
                          {item?.row != null
                            ? `Row ${item.row}`
                            : `Error ${index + 1}`}
                          :
                        </strong>{' '}
                        {typeof item === 'string'
                          ? item
                          : item?.message ||
                            JSON.stringify(item)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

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
                disabled={!file || importing}
              >
                {importing ? 'Importing...' : 'Import Leads'}
              </button>
            )}
          </footer>
        </form>
      </section>
    </div>
  )
}
