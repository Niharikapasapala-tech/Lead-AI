
import './Toast.css'

function Toast({ message, onClose }) {
  if (!message) {
    return null
  }

  return (
    <div className="toast-notification">
      <span className="toast-icon">✓</span>

      <p>{message}</p>

      <button type="button" onClick={onClose}>
        ×
      </button>
    </div>
  )
}

export default Toast
