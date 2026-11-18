import { useState } from "react";
import ContactMethodsList from "../components/contact/ContactMethodsList";
import ContactMethodForm from "../components/contact/ContactMethodForm";
import PreferredContactSelect from "../components/contact/PreferredContactSelect";
import ContactProgress from "../components/contact/ContactProgress";
import "./ContactPage.css";

// TEMPORARY: local mock data until the backend contract is agreed.
// Rahul will replace the handlers with contactService.js calls.

const MOCK_METHODS = [
  { id: 1, lead_id: 1, type: "email", value: "john@acme.com", note: "Work email", is_preferred: true },
  { id: 2, lead_id: 1, type: "phone", value: "+91 98765 43210", note: "", is_preferred: false },
  { id: 3, lead_id: 1, type: "linkedin", value: "https://linkedin.com/in/john-doe", note: "", is_preferred: false },
];

const MOCK_PROGRESS = {
  contact_status: "in_progress",
  approach_notes: "Sent intro email. Waiting for reply.",
  last_contacted_at: "",
  next_follow_up_at: "",
};

function ContactPage({ lead = null, leadName = "Selected lead" }) {
  const leadId = lead?.id ?? 1;

  const [methods, setMethods] = useState(MOCK_METHODS);
  const [progress, setProgress] = useState(MOCK_PROGRESS);
  const [formMode, setFormMode] = useState(null); // null | "add" | method being edited

  const preferred = methods.find((m) => m.is_preferred);

  const handleSubmitMethod = (values) => {
    if (formMode === "add") {
      const nextId = Math.max(0, ...methods.map((m) => m.id)) + 1;
      setMethods((list) => [...list, { id: nextId, lead_id: leadId, is_preferred: list.length === 0, ...values }]);
    } else {
      setMethods((list) => list.map((m) => (m.id === formMode.id ? { ...m, ...values } : m)));
    }
    setFormMode(null);
  };

  const handleRemove = (id) => {
    setMethods((list) => {
      const remaining = list.filter((m) => m.id !== id);
      if (remaining.length && !remaining.some((m) => m.is_preferred)) {
        remaining[0] = { ...remaining[0], is_preferred: true };
      }
      return remaining;
    });
  };

  const handleSelectPreferred = (id) => {
    setMethods((list) => list.map((m) => ({ ...m, is_preferred: m.id === id })));
  };

  const handleSaveProgress = (values) => setProgress(values);

  return (
    <div className="contact-page">
      <header className="contact-page__header">
        <h2>Contact</h2>
        <p>{lead?.name || leadName}</p>
      </header>

      <div className="contact-page__grid">
        <div className="contact-page__col">
          {formMode ? (
            <ContactMethodForm
              key={formMode === "add" ? "add" : formMode.id}
              initialValue={formMode === "add" ? null : formMode}
              onSubmit={handleSubmitMethod}
              onCancel={() => setFormMode(null)}
            />
          ) : (
            <ContactMethodsList
              methods={methods}
              onAdd={() => setFormMode("add")}
              onEdit={(m) => setFormMode(m)}
              onRemove={handleRemove}
            />
          )}

          <PreferredContactSelect
            methods={methods}
            selectedId={preferred ? preferred.id : null}
            onChange={handleSelectPreferred}
          />
        </div>

        <div className="contact-page__col">
          <ContactProgress progress={progress} onSave={handleSaveProgress} />
        </div>
      </div>
    </div>
  );
}

export default ContactPage;