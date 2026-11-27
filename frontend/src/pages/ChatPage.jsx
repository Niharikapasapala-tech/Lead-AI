import { useEffect, useRef, useState, useCallback } from 'react'
import AiTypingIndicator from '../components/AiTypingIndicator.jsx'
import ChatMessage from '../components/chatbot/ChatMessage.jsx'
import ConversationSidebar from '../components/chatbot/ConversationSidebar.jsx'
import {
  listConversations,
  getConversation,
  renameConversation,
  deleteConversation,
  sendChatMessage,
} from '../api/chatbotService.js'
import './ChatPage.css'

const QUICK_PROMPTS = [
  'How can I prioritize my leads?',
  'Write a personalized follow-up email template.',
  'What qualifies a lead as high priority?',
  'Give me 3 outreach objection handling strategies.',
]

function ChatPage() {
  const [conversations, setConversations] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [activeTitle, setActiveTitle] = useState('')
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [loadingList, setLoadingList] = useState(true)
  const [error, setError] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const conversationRef = useRef(null)
  const inputRef = useRef(null)

  // Scroll conversation to bottom whenever messages or sending state changes
  useEffect(() => {
    const el = conversationRef.current
    if (el) {
      el.scrollTop = el.scrollHeight
    }
  }, [messages, sending])

  // Initial load of past conversations
  const fetchConversationsList = useCallback(async () => {
    try {
      setLoadingList(true)
      const data = await listConversations()
      setConversations(data)
      return data
    } catch (err) {
      console.error('Failed to load conversations:', err)
      return []
    } finally {
      setLoadingList(false)
    }
  }, [])

  useEffect(() => {
    fetchConversationsList().then((list) => {
      // Optional: If conversations exist, load the most recent one
      if (list && list.length > 0 && !activeId) {
        handleSelectConversation(list[0].id)
      }
    })
  }, [])

  // Load an existing conversation's messages
  const handleSelectConversation = async (convId) => {
    if (sending) return
    setError('')
    setActiveId(convId)
    setLoadingHistory(true)

    try {
      const data = await getConversation(convId)
      if (data) {
        setActiveTitle(data.title || 'Conversation')
        const formatted = (data.messages || []).map((m) => ({
          id: m.id || crypto.randomUUID(),
          sender: m.role === 'assistant' ? 'ai' : 'user',
          text: m.content,
        }))
        setMessages(formatted)
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to load conversation history.')
    } finally {
      setLoadingHistory(false)
      inputRef.current?.focus()
    }
  }

  // Switch to a new chat
  const handleNewConversation = () => {
    if (sending) return
    setActiveId(null)
    setActiveTitle('')
    setMessages([])
    setError('')
    setDraft('')
    inputRef.current?.focus()
  }

  // Rename a conversation
  const handleRename = async (convId, newTitle) => {
    try {
      await renameConversation(convId, newTitle)
      setConversations((prev) =>
        prev.map((c) => (c.id === convId ? { ...c, title: newTitle } : c))
      )
      if (activeId === convId) {
        setActiveTitle(newTitle)
      }
    } catch (err) {
      console.error('Failed to rename conversation:', err)
    }
  }

  // Delete a conversation
  const handleDelete = async (convId) => {
    try {
      await deleteConversation(convId)
      setConversations((prev) => prev.filter((c) => c.id !== convId))
      if (activeId === convId) {
        handleNewConversation()
      }
    } catch (err) {
      console.error('Failed to delete conversation:', err)
    }
  }

  // Send message through LangGraph
  const handleSendMessage = async (customPrompt = null) => {
    const textToSend = typeof customPrompt === 'string' ? customPrompt : draft
    const prompt = textToSend.trim()
    if (!prompt || sending) return

    setSending(true)
    setError('')
    setDraft('')

    const tempUserMsg = {
      id: crypto.randomUUID(),
      sender: 'user',
      text: prompt,
    }
    setMessages((prev) => [...prev, tempUserMsg])

    try {
      const res = await sendChatMessage(prompt, activeId)
      const assistantText = res.assistant_response

      const tempAiMsg = {
        id: crypto.randomUUID(),
        sender: 'ai',
        text: assistantText,
      }
      setMessages((prev) => [...prev, tempAiMsg])

      // If this was a new conversation, update active state & list
      if (!activeId && res.conversation_id) {
        setActiveId(res.conversation_id)
        setActiveTitle(res.conversation_title || 'New Conversation')
        fetchConversationsList()
      } else if (res.conversation_title && res.conversation_title !== activeTitle) {
        setActiveTitle(res.conversation_title)
        setConversations((prev) =>
          prev.map((c) =>
            c.id === activeId ? { ...c, title: res.conversation_title } : c
          )
        )
      }
    } catch (err) {
      const errMsg =
        err?.response?.data?.message ||
        err?.message ||
        'Unable to generate AI response. Please try again.'
      setError(errMsg)
    } finally {
      setSending(false)
      inputRef.current?.focus()
    }
  }

  return (
    <section className="chat-page-container" aria-labelledby="chat-title">
      <div className="chat-layout">
        {/* ChatGPT Recent Conversations Sidebar */}
        <ConversationSidebar
          conversations={conversations}
          activeId={activeId}
          onSelectConversation={handleSelectConversation}
          onNewConversation={handleNewConversation}
          onRenameConversation={handleRename}
          onDeleteConversation={handleDelete}
          isLoading={loadingList}
          isOpen={sidebarOpen}
          onCloseMobile={() => setSidebarOpen(false)}
        />

        {/* Mobile backdrop */}
        {sidebarOpen && (
          <div
            className="chat-sidebar-backdrop"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* Main Chat Panel */}
        <div className="chat-panel">
          <header className="chat-panel-header">
            <button
              type="button"
              className="chat-mobile-sidebar-toggle"
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-label="Toggle conversations sidebar"
            >
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>

            <span className="chat-assistant-avatar" aria-hidden="true">
              AI
            </span>
            <div className="chat-header-info">
              <strong className="chat-header-title">
                {activeTitle || (activeId ? 'Conversation' : 'New Chat')}
              </strong>
              <span className="chat-online-label">LangGraph Memory Active</span>
            </div>

            {/* <div className="chat-header-actions">
              <button
                type="button"
                className="chat-header-new-btn"
                onClick={handleNewConversation}
                disabled={sending}
                title="Start a new chat session"
              >
                + New Chat
              </button>
            </div> */}
          </header>

          {/* Conversation history */}
          <div
            className="chat-conversation"
            ref={conversationRef}
            role="log"
            aria-live="polite"
            aria-relevant="additions"
          >
            {loadingHistory ? (
              <div className="chat-loading-history">
                <div className="chat-loading-spinner" />
                <p>Retrieving conversation memory from database...</p>
              </div>
            ) : messages.length === 0 ? (
              <div className="chat-welcome">
                <span className="chat-welcome-mark" aria-hidden="true">
                  ✦
                </span>
                <h2>How can I help you today?</h2>
                <p>
                  Conversations and memory are saved in the database with LangGraph.
                  Select a past session or start a new prompt.
                </p>
                <div className="chat-quick-prompts">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => handleSendMessage(prompt)}
                      disabled={sending}
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((message) => (
                <ChatMessage key={message.id} message={message} />
              ))
            )}

            {sending && <AiTypingIndicator text="Thinking with memory..." />}
          </div>

          {/* Message composer */}
          <div className="chat-compose-area">
            {error && (
              <div className="chat-error" role="alert">
                <span>{error}</span>
              </div>
            )}

            <form
              className="chat-composer"
              onSubmit={(e) => {
                e.preventDefault()
                handleSendMessage()
              }}
            >
              <label className="sr-only" htmlFor="chat-message-input">
                Your message
              </label>
              <textarea
                id="chat-message-input"
                ref={inputRef}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    handleSendMessage()
                  }
                }}
                placeholder="Message Lead Pilot AI (memory enabled)..."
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
            <p className="chat-compose-hint">
              Enter to send · Shift + Enter for a new line · Memory saved automatically
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

export default ChatPage
