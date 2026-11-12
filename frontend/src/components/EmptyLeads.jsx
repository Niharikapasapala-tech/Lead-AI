import './EmptyLeads.css';

function EmptyLeads() {
  return (
    <div className="empty-leads-container">
      <div className="empty-leads-icon">📭</div>

      <h2>No leads yet</h2>

      <p>Add your first lead to get started.</p>

      <button onClick={() => console.log("Add lead clicked")}>
        Add Lead
      </button>
    </div>
  );
}

export default EmptyLeads;