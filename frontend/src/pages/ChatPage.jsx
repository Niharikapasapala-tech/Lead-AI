import { useEffect, useRef, useState } from 'react'
import AiTypingIndicator from '../components/AiTypingIndicator.jsx'
import { sendChatMessage } from '../api/chatbotService.js'
import ChatMessage from '../components/chatbot/ChatMessage.jsx'
import './ChatPage.css'

const QUICK_PROMPTS = [
  'How can I prioritize my leads?',
  'Write a friendly follow-up message.',
  'What makes a lead high priority?',
]

function ChatPage() {
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [retryRequest, setRetryRequest] = useState(null)
  const conversationRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    const conversation = conversationRef.current
    if (conversation) conversation.scrollTop = conversation.scrollHeight
  }, [messages, sending])

  const requestAnswer = async (prompt, history) => {
    setSending(true)
    setError('')

    try {
      const answer = await sendChatMessage(prompt, history)
      setMessages((current) => [
        ...current,
        { id: crypto.randomUUID(), sender: 'ai', text: answer },
      ])
      setRetryRequest(null)
    } catch (requestError) {
      setError(requestError.message || 'Unable to send your message.')
      setRetryRequest({ prompt, history })
    } finally {
      setSending(false)
      inputRef.current?.focus()
    }
  }

  const sendMessage = async (value = draft) => {
    const prompt = value.trim()
    if (!prompt || sending) return

    const history = messages.slice(-20).map(({ sender, text }) => ({
      role: sender === 'ai' ? 'assistant' : 'user',
      content: text,
    }))

    setMessages((current) => [
      ...current,
      { id: crypto.randomUUID(), sender: 'user', text: prompt },
    ])
    setDraft('')
    await requestAnswer(prompt, history)
  }

  const clearConversation = () => {
    if (sending) return
    setMessages([])
    setError('')
    setRetryRequest(null)
    inputRef.current?.focus()
  }

  return (
    <section className="chat-page" aria-labelledby="chat-title">
      <header className="chat-page-heading">
        <div>
          <span className="chat-kicker">LEAD PILOT ASSISTANT</span>
          <h1 id="chat-title">AI chat</h1>
          <p>Ask for help with lead prioritization, outreach, and your sales workflow.</p>
        </div>
        <button
          className="chat-clear-button"
          type="button"
          onClick={clearConversation}
          disabled={sending || messages.length === 0}
        >
          New conversation
        </button>
      </header>

      <div className="chat-panel">
        <div className="chat-panel-header">
          <span className="chat-assistant-avatar" aria-hidden="true">AI</span>
          <div>
            <strong>Lead Pilot AI</strong>
            <span className="chat-online-label">Ready to help</span>
          </div>
          <span className="chat-panel-label">Assistant</span>
        </div>

        <div className="chat-conversation" ref={conversationRef} role="log" aria-live="polite" aria-relevant="additions">
          {messages.length === 0 ? (
            <div className="chat-welcome">
              <span className="chat-welcome-mark" aria-hidden="true">✦</span>
              <h2>How can I help you today?</h2>
              <p>Ask a question or choose a prompt to get started.</p>
              <div className="chat-quick-prompts">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendMessage(prompt)}
                    disabled={sending}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            // messages.map((message) => (
            //   <article
            //     key={message.id}
            //     className={`chat-message chat-message-${message.sender}`}
            //   >
            //     {message.sender === 'ai' && (
            //       <span className="chat-message-avatar" aria-hidden="true">AI</span>
            //     )}
            //     <div className="chat-message-content">
            //       <span className="chat-message-author">
            //         {message.sender === 'user' ? 'You' : 'Lead Pilot AI'}
            //       </span>
            //       <p>{message.text}</p>
            //     </div>
            //   </article>
            // ))
            messages.map((message) => (
              <ChatMessage
                key={message.id}
                message={message}
              />
            ))
          )}

          {sending && <AiTypingIndicator text="Thinking..." />}
        </div>

        <div className="chat-compose-area">
          {error && (
            <div className="chat-error" role="alert">
              <span>{error}</span>
              {retryRequest && (
                <button
                  type="button"
                  onClick={() => requestAnswer(retryRequest.prompt, retryRequest.history)}
                  disabled={sending}
                >
                  Try again
                </button>
              )}
            </div>
          )}
          <form
            className="chat-composer"
            onSubmit={(event) => {
              event.preventDefault()
              sendMessage()
            }}
          >
            <label className="sr-only" htmlFor="chat-message-input">
              Your message
            </label>
            <textarea
              id="chat-message-input"
              ref={inputRef}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  sendMessage()
                }
              }}
              placeholder="Message Lead Pilot AI..."
              maxLength={4000}
              rows={1}
              disabled={sending}
            />
            <button
              className="chat-send-button"
              type="submit"
              disabled={sending || !draft.trim()}
              aria-label="Send message"
              title="Send message"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 12h14M13 5l7 7-7 7" />
              </svg>
            </button>
          </form>
          <p className="chat-compose-hint">Enter to send · Shift + Enter for a new line</p>
        </div>
      </div>
    </section>
  )
}

export default ChatPage
