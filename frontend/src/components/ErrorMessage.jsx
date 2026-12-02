import { useState } from 'react';
import './ErrorMessage.css';

// onRetry (optional): called when "Try again" is clicked. Without it the
// button only counts clicks, as before.
function ErrorMessage({ message, onRetry }) {
  const [tries, setTries] = useState(0);

  const handleRetry = () => {
    setTries(tries + 1);
    if (onRetry) onRetry();
  };

  return (
    <div className="error-message" role="alert">
      <strong>Something went wrong</strong>

      <p>{message}</p>

      <button
        type="button"
        className="error-message-button"
        onClick={handleRetry}
      >
        {onRetry ? 'Retry' : 'Try again'}
      </button>

      {!onRetry && tries > 0 && (
        <small>Retried {tries} time(s)</small>
      )}
    </div>
  );
}

export default ErrorMessage;
