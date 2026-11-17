
import { useState } from 'react';
import './ConfirmDelete.css';

function ConfirmDelete({ leadName }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isDeleted, setIsDeleted] = useState(false);

  const handleDelete = () => {
    setIsDeleted(true);
    setIsOpen(false);
  };

  if (isDeleted) {
    return (
      <div className="delete-success">
        {leadName} was deleted successfully.
      </div>
    );
  }

  return (
    <>
      <button
        className="delete-trigger"
        onClick={() => setIsOpen(true)}
      >
        <span>🗑</span> Delete lead
      </button>

      {isOpen && (
        <div className="delete-overlay">
          <div
            className="delete-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-title"
          >
            <div className="delete-modal-content">
              <div className="delete-icon">
                <span>🗑</span>
              </div>

              <h2 id="delete-title">Delete lead?</h2>

              <p>
                Are you sure you want to delete
                <strong> {leadName}</strong>?
                This action cannot be undone.
              </p>
            </div>

            <div className="delete-modal-actions">
              <button
                className="cancel-button"
                onClick={() => setIsOpen(false)}
              >
                Cancel
              </button>

              <button
                className="confirm-button"
                onClick={handleDelete}
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default ConfirmDelete;
