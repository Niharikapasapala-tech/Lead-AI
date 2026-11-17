
import './AiInsightCard.css';

function AiInsightCard({ title, insight, confidence }) {

  let confidenceLevel = '';
  let confidenceClass = '';

  if (confidence >= 70) {
    confidenceLevel = 'High';
    confidenceClass = 'high';
  } else if (confidence >= 40) {
    confidenceLevel = 'Medium';
    confidenceClass = 'medium';
  } else {
    confidenceLevel = 'Low';
    confidenceClass = 'low';
  }

  return (
    <div className="ai-insight-card">

      <h3>{title}</h3>

      <p className="ai-insight-text">
        {insight}
      </p>

      <div className="ai-confidence">
        Confidence:
        <span className={confidenceClass}>
          {' '}{confidenceLevel} ({confidence}%)
        </span>
      </div>

    </div>
  );
}

export default AiInsightCard;
