import './AiSuggestionBox.css'

function AiSuggestionBox({ leadName, suggestions = [] }) {
  return (
    <div className="ai-suggestion-box">
      <div className="ai-suggestion-header">
        <span className="ai-suggestion-tag">AI</span>
        <h3 className="ai-suggestion-title">Next best action for {leadName}</h3>
      </div>
      <ul className="ai-suggestion-list">
        {suggestions.map((suggestion, index) => (
          <li key={index} className="ai-suggestion-item">
            {suggestion}
          </li>
        ))}
      </ul>
    </div>
  )
}

export default AiSuggestionBox