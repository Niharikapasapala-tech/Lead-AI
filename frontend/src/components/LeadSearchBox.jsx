
import { useState } from "react";
import "./LeadSearchBox.css";

function LeadSearchBox() {
  const [query, setQuery] = useState("");

  return (
    <div className="lead-search-box">
      <input
        type="text"
        placeholder="Search leads by name or email"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {query !== "" && (
        <p>Searching for: {query}</p>
      )}
    </div>
  );
}

export default LeadSearchBox;
