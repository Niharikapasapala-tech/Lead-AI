import { useState } from "react";
import { METHOD_LABELS } from "./ContactMethodsList";
import "./ContactMethodForm.css";

// Presentational form for adding / editing ONE contact method.
// Props: initialValue (null = add), onSubmit, onCancel, submitting

const EMPTY = { type: "email", value: "", note: "" };

const PLACEHOLDERS = {
  email: "name@company.com",
  phone: "+91 98765 43210",
  linkedin: "https://linkedin.com/in/...",
  instagram: "@handle or profile URL",
  other: "Contact detail",
};

function validate({ type, value }) {
  const v = value.trim();
  if (!v) return "Please enter the contact detail.";
  if (type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return "Enter a valid email address.";
  if (type === "phone" && v.replace(/\D/g, "").length < 7) return "Enter a valid phone number.";
  return "";
}

function ContactMethodForm({ initialValue = null, onSubmit, onCancel, submitting = false }) {
  const [form, setForm] = useState(
    initialValue ? { type: initialValue.type, value: initialValue.value, note: initialValue.note || "" } : EMPTY
  );
  const [error, setError] = useState("");

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setError("");
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const msg = validate(form);
    if (msg) return setError(msg);
    onSubmit?.({ type: form.type, value: form.value.trim(), note: form.note.trim() });
  };

  return (
    <form className="cmf" onSubmit={handleSubmit} noValidate>
      <h3 className="cmf__title">{initialValue ? "Edit contact method" : "Add contact method"}</h3>

      <label className="cmf__field">
        <span>Type</span>
        <select name="type" value={form.type} onChange={handleChange}>
          {Object.entries(METHOD_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>

      <label className="cmf__field">
        <span>Value</span>
        <input
          name="value"
          value={form.value}
          onChange={handleChange}
          placeholder={PLACEHOLDERS[form.type]}
          autoFocus
        />
      </label>

      <label className="cmf__field">
        <span>Note (optional)</span>
        <input name="note" value={form.note} onChange={handleChange} placeholder="e.g. Best reached after 5 PM" />
      </label>

      {error && <p className="cmf__error" role="alert">{error}</p>}

      <div className="cmf__actions">
        <button type="button" className="cmf__btn" onClick={onCancel} disabled={submitting}>
          Cancel
        </button>
        <button type="submit" className="cmf__btn cmf__btn--primary" disabled={submitting}>
          {submitting ? "Saving..." : initialValue ? "Update" : "Add"}
        </button>
      </div>
    </form>
  );
}

export default ContactMethodForm;