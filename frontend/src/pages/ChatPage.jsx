import { useEffect, useRef, useState, useCallback } from 'react'
import AiTypingIndicator from '../components/AiTypingIndicator.jsx'
import ChatMessage from '../components/chatbot/ChatMessage.jsx'
import ConversationSidebar from '../components/chatbot/ConversationSidebar.jsx'
import {
  listConversations,
  getConversation,
  renameConversation,
  deleteConversation,
  streamChatMessage,
  uploadChatAttachment,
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
  const [attachment, setAttachment] = useState(null)
  const [uploading, setUploading] = useState(false)

  const conversationRef = useRef(null)
  const inputRef = useRef(null)
  const fileInputRef = useRef(null)
  const streamTimerRef = useRef(null)

  // Clear any in-flight streaming reveal timer on unmount
  useEffect(() => {
    return () => {
      if (streamTimerRef.current) clearTimeout(streamTimerRef.current)
    }
  }, [])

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
    setAttachment(null)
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

  // Upload & extract text from an attached file
  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setUploading(true)
    setError('')
    try {
      const data = await uploadChatAttachment(file)
      setAttachment({ name: data.filename || file.name, text: data.text })
      inputRef.current?.focus()
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Unable to read the file.')
    } finally {
      setUploading(false)
    }
  }

  // Send message through LangGraph
  const handleSendMessage = async (customPrompt = null) => {
    const textToSend = typeof customPrompt === 'string' ? customPrompt : draft
    const prompt = textToSend.trim()
    const attach = attachment
    if ((!prompt && !attach) || sending || uploading) return

    setSending(true)
    setError('')
    setDraft('')
    setAttachment(null)

    const tempUserMsg = {
      id: crypto.randomUUID(),
      sender: 'user',
      text: attach ? `${prompt}${prompt ? '\n\n' : ''}📎 ${attach.name}` : prompt,
    }
    const aiMsgId = crypto.randomUUID()
    setMessages((prev) => [
      ...prev,
      tempUserMsg,
      { id: aiMsgId, sender: 'ai', text: '', streaming: true },
    ])

    // Progressive reveal: accumulate the full target text as tokens arrive, but
    // paint it in small slices on a timer. This guarantees a visible token-by-token
    // stream even when the network/provider delivers the answer in large chunks
    // (which React would otherwise batch into a single render).
    let target = ''
    let shown = 0
    const reveal = () => {
      if (shown < target.length) {
        shown = Math.min(target.length, shown + 6)
        setMessages((prev) =>
          prev.map((m) =>
            m.id === aiMsgId ? { ...m, text: target.slice(0, shown) } : m
          )
        )
      }
      streamTimerRef.current = setTimeout(reveal, 16)
    }
    streamTimerRef.current = setTimeout(reveal, 16)

    try {
      const { meta } = await streamChatMessage({
        message: prompt || 'Please review the attached file.',
        conversationId: activeId,
        attachment: attach,
        onToken: (chunk) => {
          target += chunk
        },
        onMeta: (data) => {
          if (!activeId && data?.conversation_id) {
            setActiveId(data.conversation_id)
            setActiveTitle(data.conversation_title || 'New Conversation')
            fetchConversationsList()
          } else if (data?.conversation_title && data.conversation_title !== activeTitle) {
            setActiveTitle(data.conversation_title)
            setConversations((prev) =>
              prev.map((c) =>
                c.id === activeId ? { ...c, title: data.conversation_title } : c
              )
            )
          }
        },
      })

      // Paint any remaining text and clear the streaming flag.
      if (streamTimerRef.current) clearTimeout(streamTimerRef.current)
      setMessages((prev) =>
        prev.map((m) =>
          m.id === aiMsgId ? { ...m, text: target, streaming: false } : m
        )
      )

      if (!meta?.conversation_id && !activeId) {
        fetchConversationsList()
      }
    } catch (err) {
      if (streamTimerRef.current) clearTimeout(streamTimerRef.current)
      setMessages((prev) => prev.filter((m) => m.id !== aiMsgId || m.text))
      const errMsg =
        err?.response?.data?.message ||
        err?.message ||
        'Unable to generate AI response. Please try again.'
      setError(errMsg)
    } finally {
      if (streamTimerRef.current) {
        clearTimeout(streamTimerRef.current)
        streamTimerRef.current = null
      }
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
              messages
                .filter((m) => !(m.streaming && !m.text))
                .map((message) => (
                  <ChatMessage key={message.id} message={message} />
                ))
            )}

            {sending && !messages.some((m) => m.streaming && m.text) && (
              <AiTypingIndicator text="Thinking with memory..." />
            )}
          </div>

          {/* Message composer */}
          <div className="chat-compose-area">
            {error && (
              <div className="chat-error" role="alert">
                <span>{error}</span>
              </div>
            )}

            {(attachment || uploading) && (
              <div className="chat-attachment">
                {uploading ? (
                  <span className="chat-attachment-chip is-loading">Reading file…</span>
                ) : (
                  <span className="chat-attachment-chip">
                    📎 {attachment.name}
                    <button
                      type="button"
                      className="chat-attachment-remove"
                      onClick={() => setAttachment(null)}
                      aria-label="Remove attachment"
                    >
                      ×
                    </button>
                  </span>
                )}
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
              <input
                ref={fileInputRef}
                type="file"
                className="sr-only"
                accept=".txt,.csv,.md,.json,.log,.yaml,.yml,.py,.js,.ts,.jsx,.tsx,.html,.css,.xml,.ini,.cfg,.sql,.sh,.pdf,.docx"
                onChange={handleFileSelected}
                tabIndex={-1}
              />
              <button
                type="button"
                className="chat-attach-button"
                onClick={() => fileInputRef.current?.click()}
                disabled={sending || uploading}
                aria-label="Attach a file"
                title="Attach a file (txt, pdf, docx)"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                </svg>
              </button>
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
                disabled={sending || uploading || (!draft.trim() && !attachment)}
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
