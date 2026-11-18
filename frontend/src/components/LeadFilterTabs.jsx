
import './LeadFilterTabs.css'

const tabs = ['All', 'Hot', 'Warm', 'Cold']

function LeadFilterTabs({ active, onFilterChange }) {
  return (
    <div className="lead-filter-tabs">
      <div className="lead-filter-tabs-list">
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            className={`lead-filter-tabs-button${active === tab ? ' lead-filter-tabs-active' : ''}`}
            onClick={() => onFilterChange(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      <p className="lead-filter-tabs-label">
        Showing: {active} leads
      </p>
    </div>
  )
}

export default LeadFilterTabs
