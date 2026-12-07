
import "./ValidationStatus.css";

function ValidationStatus({ status = "Pending", onChange }) {
  const statuses = ["Pending", "In Progress", "Completed"];

  return (
    <section className="validation-status">
      <h3>Validation Status</h3>

      <p className="validation-status-description">
        Track the progress of lead validation.
      </p>

      <div className="validation-status-field">
        <label htmlFor="validationStatus">Current Status</label>

        <select
          id="validationStatus"
          value={status}
          onChange={(e) => onChange?.(e.target.value)}
        >
          {statuses.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </div>
    </section>
  );
}
 
export default ValidationStatus;
