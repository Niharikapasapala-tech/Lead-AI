import './AiTypingIndicator.css'

function AiTypingIndicator({ text = 'AI is typing', showAvatar = true }) {
  return (
    <div className="ai-typing-indicator" role="status" aria-live="polite">
      {showAvatar && (
        <div className="ai-typing-avatar" aria-hidden="true">
          AI
        </div>
      )}
      <div className="ai-typing-bubble">
        <div className="ai-typing-dots" aria-hidden="true">
          <span className="ai-typing-dot" />
          <span className="ai-typing-dot" />
          <span className="ai-typing-dot" />
        </div>
        <span className="ai-typing-text">{text}</span>
      </div>
    </div>
  )
}

export default AiTypingIndicator
