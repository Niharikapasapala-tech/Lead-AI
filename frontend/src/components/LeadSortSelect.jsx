
import { useState } from "react";
import "./LeadSortSelect.css";

function LeadSortSelect() {
  const options = [
    "Newest",
    "Oldest",
    "Score: high to low",
    "Score: low to high"
  ];

  const [sortBy, setSortBy] = useState("Newest");

  return (
    <div className="lead-sort-select">
      <div className="lead-sort-select-row">
        <label className="lead-sort-select-label" htmlFor="lead-sort">
          Sort By
        </label>

        <select
          id="lead-sort"
          className="lead-sort-select-dropdown"
          value={sortBy}
          onChange={(event) => setSortBy(event.target.value)}
        >
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </div>

      <p className="lead-sort-select-current">
        Sorted by: {sortBy}
      </p>
    </div>
  );
}

export default LeadSortSelect;
