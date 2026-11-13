
import { useState } from "react";
import "./AddLeadForm.css";

function AddLeadForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();

    console.log({ name, email, phone });

    setName("");
    setEmail("");
    setPhone("");
  };

  return (
    <div className="lead-page">
      <div className="lead-card">
        <div className="lead-icon">＋</div>

        <span className="lead-badge">New Lead</span>

        <h2>Add New Lead</h2>
        <p className="lead-description">
          Enter the contact information to create a new lead.
        </p>

        <form onSubmit={handleSubmit}>
          <div className="lead-field">
            <label htmlFor="name">Full Name</label>
            <input
              id="name"
              type="text"
              placeholder="Enter full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="lead-field">
            <label htmlFor="email">Email Address</label>
            <input
              id="email"
              type="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="lead-field">
            <label htmlFor="phone">Phone Number</label>
            <input
              id="phone"
              type="tel"
              placeholder="Enter phone number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
          </div>

          <button type="submit">
            Create Lead
          </button>
        </form>

        <div className="lead-footer">
          Lead Pilot AI · Contact Management
        </div>
      </div>
    </div>
  );
}

export default AddLeadForm;
