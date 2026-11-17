
import "./LeadStatusBadge.css";

function LeadStatusBadge({ status }) {
  return (
    <span className={`lead-status-badge lead-status-badge-${status.toLowerCase()}`}>
      {status}
    </span>
  );
}

export default LeadStatusBadge;
