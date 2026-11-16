
import { useState } from 'react';
import './ErrorMessage.css';

function ErrorMessage({ message }) {
  const [tries, setTries] = useState(0);

  return (
    <div className="error-message">
      <strong>Something went wrong</strong>

      <p>{message}</p>

      <button
        className="error-message-button"
        onClick={() => setTries(tries + 1)}
      >
        Try again
      </button>

      {tries > 0 && (
        <small>Retried {tries} time(s)</small>
      )}
    </div>
  );
}

export default ErrorMessage;
