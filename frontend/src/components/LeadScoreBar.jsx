import './LeadScoreBar.css'

function LeadScoreBar({ score }) {
  let colorClass = 'red'
  if (score >= 70) {
    colorClass = 'green'
  } else if (score >= 40) {
    colorClass = 'orange'
  }

  return (
    <div className="lead-score-bar">
      <p>Lead score: {score}/100</p>
      <div className="bar-bg">
        <div className={`bar-fill ${colorClass}`} style={{ width: score + "%" }}></div>
      </div>
    </div>
  )
}

export default LeadScoreBar