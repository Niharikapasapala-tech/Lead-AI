
import { useState } from 'react'
import './AiQuickPrompts.css'

function AiQuickPrompts({ prompts }) {
  const [picked, setPicked] = useState('')

  return (
    <div className="ai-quick-prompts">
      <div className="ai-quick-prompts-list">
        {prompts.map((prompt) => (
          <button
            type="button"
            key={prompt}
            className={`ai-quick-prompts-button ${
              picked === prompt ? 'ai-quick-prompts-selected' : ''
            }`}
            onClick={() => setPicked(prompt)}
          >
            {prompt}
          </button>
        ))}
      </div>

      {picked && (
        <p className="ai-quick-prompts-answer">
          You asked: {picked}
        </p>
      )}
    </div>
  )
}

export default AiQuickPrompts
