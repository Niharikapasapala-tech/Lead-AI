import { useEffect, useState } from "react";
import "./ContactProgress.css";

// Presentational: contact status + approach notes (+ optional follow-up dates).
// Props: progress, onSave, saving, showFollowUp
// NOTE: status values below are a DRAFT. Confirm exact labels with Arun / Saketh.

export const CONTACT_STATUSES = [
  { value: "not_contacted", label: "Not Contacted" },
  { value: "in_progress", label: "In Progress" },
  { value: "contacted", label: "Contacted" },
  { value: "replied", label: "Replied" },
  { value: "no_response", label: "No Response" },
];

const EMPTY = { contact_status: "not_contacted", approach_notes: "", last_contacted_at: "", next_follow_up_at: "" };

function ContactProgress({ progress = null, onSave, saving = false, showFollowUp = false }) {
  const [form, setForm] = useState({ ...EMPTY, ...(progress || {}) });

  // Re-sync when the loaded progress changes (e.g. a different lead is opened).
  useEffect(() => {
    setForm({ ...EMPTY, ...(progress || {}) });
  }, [progress]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave?.(form);
  };

  return (
    <form className="cp" onSubmit={handleSubmit}>
      <h3 className="cp__title">Contact progress</h3>

      <label className="cp__field">
        <span>Status</span>
        <select name="contact_status" value={form.contact_status} onChange={handleChange}>
          {CONTACT_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </label>

      <label className="cp__field">
        <span>Approach notes</span>
        <textarea
          name="approach_notes"
          rows={4}
          value={form.approach_notes}
          onChange={handleChange}
          placeholder="How did you approach this lead? What was the response?"
        />
      </label>

      {showFollowUp && (
        <div className="cp__row">
          <label className="cp__field">
            <span>Last contacted</span>
            <input type="date" name="last_contacted_at" value={form.last_contacted_at || ""} onChange={handleChange} />
          </label>
          <label className="cp__field">
            <span>Next follow-up</span>
            <input type="date" name="next_follow_up_at" value={form.next_follow_up_at || ""} onChange={handleChange} />
          </label>
        </div>
      )}

      <div className="cp__actions">
        <button type="submit" className="cp__btn" disabled={saving}>
          {saving ? "Saving..." : "Save progress"}
        </button>
      </div>
    </form>
  );
}

export default ContactProgress;