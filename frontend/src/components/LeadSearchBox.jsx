
import "./LeadSearchBox.css";

function LeadSearchBox({ query, onSearchChange }) {
  return (
    <div className="lead-search-box">
      <input
        type="text"
        placeholder="Search leads by name or email"
        value={query}
        onChange={(event) => onSearchChange(event.target.value)}
      />

      {query !== "" && (
        <p>Searching for: {query}</p>
      )}
    </div>
  );
}

export default LeadSearchBox;
