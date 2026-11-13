
import React from 'react';
import './LeadStatsCards.css';

function LeadStatsCards({ total, hot, converted }) {
  return (
    <div className="lead-stats-container">

      <div className="lead-stat-card">
        <p className="lead-stat-label">Total Leads</p>
        <h2>{total}</h2>
      </div>

      <div className="lead-stat-card">
        <p className="lead-stat-label">Hot Leads</p>
        <h2>{hot}</h2>
      </div>

      <div className="lead-stat-card">
        <p className="lead-stat-label">Converted</p>
        <h2>{converted}</h2>
      </div>

    </div>
  );
}

export default LeadStatsCards;
