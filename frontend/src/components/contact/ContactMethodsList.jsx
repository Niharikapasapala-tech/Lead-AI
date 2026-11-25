import "./ContactMethodsList.css";

// Presentational only: no API / database calls here.
// Props: methods, onAdd, onEdit, onRemove, disabled

export const METHOD_LABELS = {
  email: "Email",
  phone: "Phone",
  linkedin: "LinkedIn",
  instagram: "Instagram",
  other: "Other",
};

function ContactMethodsList({ methods = [], onAdd, onEdit, onRemove, disabled = false }) {
  return (
    <section className="cml">
      <header className="cml__header">
        <h3 className="cml__title">Contact methods</h3>
        <button type="button" className="cml__btn cml__btn--primary" onClick={onAdd} disabled={disabled}>
          + Add method
        </button>
      </header>

      {methods.length === 0 ? (
        <p className="cml__empty">No contact methods yet. Add email, phone, LinkedIn or Instagram.</p>
      ) : (
        <ul className="cml__list">
          {methods.map((m) => (
            <li key={m.id} className="cml__item">
              <span className={`cml__badge cml__badge--${m.type}`}>{METHOD_LABELS[m.type] || m.type}</span>

              <div className="cml__body">
                <p className="cml__value">
                  {m.value}
                  {m.is_preferred && <span className="cml__preferred">Preferred</span>}
                </p>
                {m.note && <p className="cml__note">{m.note}</p>}
              </div>

              <div className="cml__actions">
                <button type="button" className="cml__btn" onClick={() => onEdit?.(m)} disabled={disabled}>
                  Edit
                </button>
                <button
                  type="button"
                  className="cml__btn cml__btn--danger"
                  onClick={() => onRemove?.(m.id)}
                  disabled={disabled}
                >
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default ContactMethodsList;