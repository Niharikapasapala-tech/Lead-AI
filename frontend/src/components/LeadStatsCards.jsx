import './LeadStatsCards.css';

import ErrorMessage from './ErrorMessage.jsx';
import LoadingSpinner from './LoadingSpinner.jsx';

function formatRate(value) {
  return `${Number(value || 0).toFixed(1)}%`;
}

function LeadStatsCards({ stats, loading, error, onRetry }) {
  if (error) {
    return <ErrorMessage message={error} onRetry={onRetry} />;
  }

  if (!stats) {
    return loading ? <LoadingSpinner message="Loading stats..." /> : null;
  }

  const cards = [
    { key: 'total', label: 'Total', value: stats.total },
    { key: 'hot', label: 'Hot', value: stats.hot },
    { key: 'warm', label: 'Warm', value: stats.warm },
    { key: 'cold', label: 'Cold', value: stats.cold },
    { key: 'converted', label: 'Converted', value: stats.converted },
    {
      key: 'rate',
      label: 'Conversion rate',
      value: formatRate(stats.conversion_rate),
    },
  ];

  // Highest count first.
  const sources = Object.entries(stats.by_source || {}).sort(
    (a, b) => b[1] - a[1]
  );

  const sourceTotal =
    stats.total || sources.reduce((sum, [, count]) => sum + count, 0);

  return (
    <section className="lead-stats" aria-busy={loading}>
      <div className="lead-stats-container">
        {cards.map((card) => (
          <div
            key={card.key}
            className={`lead-stat-card lead-stat-card-${card.key}`}
          >
            <p className="lead-stat-label">{card.label}</p>
            <h2>{card.value ?? 0}</h2>
          </div>
        ))}
      </div>

      <div className="lead-sources">
        <h3>Leads by source</h3>

        {sources.length === 0 ? (
          <p className="lead-sources-empty">No source data yet.</p>
        ) : (
          <ul className="lead-sources-list">
            {sources.map(([name, count]) => {
              const share = sourceTotal ? (count / sourceTotal) * 100 : 0;

              return (
                <li key={name} className="lead-sources-row">
                  <span className="lead-sources-name">{name}</span>

                  <span className="lead-sources-bar" aria-hidden="true">
                    <span
                      className="lead-sources-fill"
                      style={{ width: `${share}%` }}
                    />
                  </span>

                  <span className="lead-sources-count">{count}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

export default LeadStatsCards;
