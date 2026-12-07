import { useEffect, useRef, useState } from 'react'
import './MoveToClosingDialog.css'

// Small dialog that asks for the product before a callback is moved to Closing.
// onConfirm(product) must return a promise; it should throw an Error (with an
// optional .fields.product) when the server refuses the transfer.
function MoveToClosingDialog({ customerName, onConfirm, onClose }) {
  const inputRef = useRef(null)
  const [product, setProduct] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape' && !saving) onClose()
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [saving, onClose])

  async function handleSubmit(event) {
    event.preventDefault()

    if (!product.trim()) {
      setError('Product is required.')
      return
    }

    setSaving(true)
    setError('')

    try {
      await onConfirm(product.trim())
    } catch (err) {
      setError(err.fields?.product || err.message || 'Unable to move to Closing.')
      setSaving(false)
    }
  }

  return (
    <div
      className="move-dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose()
      }}
    >
      <form
        className="move-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="move-dialog-title"
        onSubmit={handleSubmit}
        noValidate
      >
        <h3 id="move-dialog-title">Move to Closing</h3>
        <p>
          Which product did <strong>{customerName}</strong> agree to buy? This
          can be done only once.
        </p>

        <label htmlFor="move-dialog-product">Product</label>
        <input
          id="move-dialog-product"
          ref={inputRef}
          value={product}
          maxLength={200}
          placeholder="e.g. Interior design - 3BHK"
          aria-invalid={Boolean(error)}
          onChange={(event) => setProduct(event.target.value)}
          disabled={saving}
        />

        {error && (
          <p role="alert" className="move-dialog-error">
            {error}
          </p>
        )}

        <div className="move-dialog-actions">
          <button type="button" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="primary" disabled={saving}>
            {saving ? 'Moving...' : 'Move to Closing'}
          </button>
        </div>
      </form>
    </div>
  )
}

export default MoveToClosingDialog
