import './AiChatBubble.css'

function AiChatBubble({ sender, text }) {
  const isUser = sender === 'user'

  return (
    <div
      className={
        isUser
          ? 'ai-chat-bubble ai-chat-bubble-user'
          : 'ai-chat-bubble ai-chat-bubble-ai'
      }
    >
      <div className="ai-chat-bubble-label">{isUser ? 'You' : 'AI'}</div>
      <div className="ai-chat-bubble-text">{text}</div>
    </div>
  )
}

export default AiChatBubble