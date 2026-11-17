import './LoadingSpinner.css';

function LoadingSpinner({ message = "Loading..." }) {
  return (
    <div className="loading-spinner-container">
      <div className="loading-spinner"></div>
      <p className="loading-spinner-message">{message}</p>
    </div>
  );
}

export default LoadingSpinner;