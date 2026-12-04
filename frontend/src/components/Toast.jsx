
import './Toast.css'

function Toast({ message, onClose, variant = 'success' }) {
  if (!message) {
    return null
  }

  return (
    <div
      className={`toast-notification ${variant}`}
      role={variant === 'error' ? 'alert' : 'status'}
    >
      <span className="toast-icon">{variant === 'error' ? '!' : '✓'}</span>

      <p>{message}</p>

      <button type="button" onClick={onClose}>
        ×
      </button>
    </div>
  )
}

export default Toast
