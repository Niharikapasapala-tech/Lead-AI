
import "./LeadCard.css";

function LeadCard({ name, email, phone, company }) {
  return (
    <div className="lead-card">
      <h3 className="lead-card-title">{name}</h3>

      <p><strong>Email:</strong> {email}</p>
      <p><strong>Phone:</strong> {phone}</p>
      <p><strong>Company:</strong> {company}</p>
    </div>
  );
}

export default LeadCard;
