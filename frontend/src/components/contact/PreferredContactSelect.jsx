import { METHOD_LABELS } from "./ContactMethodsList";
import "./PreferredContactSelect.css";

// Presentational: choose the preferred NEXT contact method.
// Props: methods, selectedId, onChange, disabled

function PreferredContactSelect({ methods = [], selectedId = null, onChange, disabled = false }) {
  return (
    <section className="pcs">
      <h3 className="pcs__title">Preferred contact method</h3>

      {methods.length === 0 ? (
        <p className="pcs__empty">Add a contact method first to choose a preferred one.</p>
      ) : (
        <div className="pcs__options" role="radiogroup" aria-label="Preferred contact method">
          {methods.map((m) => (
            <label key={m.id} className={`pcs__option ${selectedId === m.id ? "pcs__option--active" : ""}`}>
              <input
                type="radio"
                name="preferred-contact"
                checked={selectedId === m.id}
                onChange={() => onChange?.(m.id)}
                disabled={disabled}
              />
              <span className="pcs__type">{METHOD_LABELS[m.type] || m.type}</span>
              <span className="pcs__value">{m.value}</span>
            </label>
          ))}
        </div>
      )}
    </section>
  );
}

export default PreferredContactSelect;