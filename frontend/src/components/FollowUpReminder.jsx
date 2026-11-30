import { useState } from 'react';
import { Link } from 'react-router-dom';
import './FollowUpReminder.css';

const TABS = [
  { key: 'today', label: 'Today' },
  { key: 'overdue', label: 'Overdue' },
];

// Dashboard.jsx still uses this until integration
function SingleReminder({ leadName, dueDate }) {
  const [done, setDone] = useState(false);

  return (
    <div className="follow-up-reminder">
      <div
        className={`follow-up-reminder-content ${
          done ? 'follow-up-reminder-completed' : ''
        }`}
      >
        <h3>Follow up with {leadName}</h3>
        <p>Due: {dueDate}</p>
      </div>

      <label className="follow-up-reminder-checkbox">
        <input
          type="checkbox"
          checked={done}
          onChange={(event) => setDone(event.target.checked)}
        />
        Done
      </label>
    </div>
  );
}

function FollowUpTabs({ today = [], overdue = [] }) {
  const [activeTab, setActiveTab] = useState('today');
  const lists = { today, overdue };
  const items = lists[activeTab];

  return (
    <div className="follow-up-panel">
      <div className="follow-up-tabs">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={`follow-up-tab ${activeTab === tab.key ? 'is-active' : ''}`}
            aria-pressed={activeTab === tab.key}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
            <span className={`follow-up-count is-${tab.key}`}>
              {lists[tab.key].length}
            </span>
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <p className="follow-up-empty">
          {activeTab === 'today'
            ? 'No follow-ups for today.'
            : 'No overdue follow-ups.'}
        </p>
      ) : (
        <ul className="follow-up-list">
          {items.map((item) => (
            <li key={item.code} className="follow-up-item">
              <div>
                <strong>{item.name}</strong>
                <span>{item.code} · {item.date} · {item.category}</span>
              </div>
              <Link to={`/app/leads/${item.code}`}>Open</Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function FollowUpReminder({ leadName, dueDate, today, overdue }) {
  if (leadName) {
    return <SingleReminder leadName={leadName} dueDate={dueDate} />;
  }

  return <FollowUpTabs today={today} overdue={overdue} />;
}

export default FollowUpReminder;