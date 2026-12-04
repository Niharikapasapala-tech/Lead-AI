import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listFollowUps } from '../api/leadsService.js';
import { toApiError } from '../api/apiErrors.js';
import ErrorMessage from './ErrorMessage.jsx';
import LoadingSpinner from './LoadingSpinner.jsx';
import './FollowUpReminder.css';

const TABS = [
  { key: 'today', label: 'Today', empty: 'No follow-ups for today.' },
  { key: 'overdue', label: 'Overdue', empty: 'No overdue follow-ups.' },
  { key: 'upcoming', label: 'Upcoming', empty: 'No upcoming follow-ups.' },
];

const EMPTY_DATA = {
  today: { count: 0, results: [] },
  overdue: { count: 0, results: [] },
  upcoming: { count: 0, results: [] },
};

function FollowUpReminder() {
  const [activeTab, setActiveTab] = useState('today');
  const [data, setData] = useState(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    Promise.all(TABS.map((tab) => listFollowUps(tab.key)))
      .then(([today, overdue, upcoming]) => {
        if (cancelled) return;
        setData({ today, overdue, upcoming });
        setError('');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(toApiError(err).message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const handleRetry = () => {
    setLoading(true);
    setError('');
    setReloadKey((key) => key + 1);
  };

  if (loading) {
    return <LoadingSpinner message="Loading follow-ups..." />;
  }

  if (error) {
    return <ErrorMessage message={error} onRetry={handleRetry} />;
  }

  const activeConfig = TABS.find((tab) => tab.key === activeTab);
  const items = data[activeTab].results;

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
              {data[tab.key].count}
            </span>
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <p className="follow-up-empty">{activeConfig.empty}</p>
      ) : (
        <ul className="follow-up-list">
          {items.map((item) => (
            <li key={item.code} className="follow-up-item">
              <div>
                <strong>{item.name}</strong>
                <span>
                  {item.code} · {item.date} · {item.category}
                </span>
              </div>
              <Link to={`/app/leads/${item.code}`}>Open</Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default FollowUpReminder;