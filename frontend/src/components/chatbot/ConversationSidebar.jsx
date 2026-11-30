import { useState, useMemo } from 'react'
import './ConversationSidebar.css'

function categorizeDate(isoString) {
  if (!isoString) return 'Older'
  const date = new Date(isoString)
  const now = new Date()

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const startOfYesterday = new Date(startOfToday.getTime() - 24 * 60 * 60 * 1000)
  const startOf7DaysAgo = new Date(startOfToday.getTime() - 7 * 24 * 60 * 60 * 1000)

  if (date >= startOfToday) return 'Today'
  if (date >= startOfYesterday) return 'Yesterday'
  if (date >= startOf7DaysAgo) return 'Previous 7 Days'
  return 'Older'
}

function ConversationSidebar({
  conversations = [],
  activeId = null,
  onSelectConversation,
  onNewConversation,
  onRenameConversation,
  onDeleteConversation,
  isLoading = false,
  isOpen = true,
  onCloseMobile = () => {},
}) {
  const [search, setSearch] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [editTitle, setEditTitle] = useState('')
  const [deletingId, setDeletingId] = useState(null)

  // Filter conversations by search term
  const filtered = useMemo(() => {
    if (!search.trim()) return conversations
    const term = search.toLowerCase()
    return conversations.filter((c) =>
      (c.title || 'New Conversation').toLowerCase().includes(term)
    )
  }, [conversations, search])

  // Group conversations
  const grouped = useMemo(() => {
    const groups = {
      Today: [],
      Yesterday: [],
      'Previous 7 Days': [],
      Older: [],
    }

    filtered.forEach((conv) => {
      const category = categorizeDate(conv.updated_at || conv.created_at)
      groups[category].push(conv)
    })

    return groups
  }, [filtered])

  const handleStartRename = (conv, e) => {
    e.stopPropagation()
    setEditingId(conv.id)
    setEditTitle(conv.title)
  }

  const handleSaveRename = async (convId, e) => {
    e?.preventDefault()
    e?.stopPropagation()
    const trimmed = editTitle.trim()
    if (trimmed && onRenameConversation) {
      await onRenameConversation(convId, trimmed)
    }
    setEditingId(null)
  }

  const handleCancelRename = (e) => {
    e?.stopPropagation()
    setEditingId(null)
  }

  const handleDeleteClick = (convId, e) => {
    e.stopPropagation()
    setDeletingId(convId)
  }

  const handleConfirmDelete = async (convId, e) => {
    e.stopPropagation()
    if (onDeleteConversation) {
      await onDeleteConversation(convId)
    }
    setDeletingId(null)
  }

  const handleCancelDelete = (e) => {
    e.stopPropagation()
    setDeletingId(null)
  }

  return (
    <aside className={`chat-sidebar ${isOpen ? 'is-open' : 'is-closed'}`} aria-label="Recent conversations">
      <div className="chat-sidebar-header">
        <button
          type="button"
          className="chat-sidebar-new-btn"
          onClick={() => {
            onNewConversation()
            onCloseMobile()
          }}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          <span>New Chat</span>
        </button>

        <button
          type="button"
          className="chat-sidebar-close-mobile-btn"
          onClick={onCloseMobile}
          aria-label="Close conversation sidebar"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>

      {conversations.length > 5 && (
        <div className="chat-sidebar-search">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search conversations..."
            aria-label="Search conversations"
          />
        </div>
      )}

      <div className="chat-sidebar-list" role="navigation">
        {isLoading && conversations.length === 0 ? (
          <div className="chat-sidebar-empty">Loading history...</div>
        ) : conversations.length === 0 ? (
          <div className="chat-sidebar-empty">
            <p>No past conversations yet.</p>
            <span>Start a chat to save your history!</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="chat-sidebar-empty">No matches found.</div>
        ) : (
          Object.entries(grouped).map(([category, items]) => {
            if (items.length === 0) return null
            return (
              <div key={category} className="chat-sidebar-group">
                <div className="chat-sidebar-group-title">{category}</div>
                {items.map((conv) => {
                  const isActive = conv.id === activeId
                  const isEditing = conv.id === editingId
                  const isDeleting = conv.id === deletingId

                  if (isEditing) {
                    return (
                      <form
                        key={conv.id}
                        className="chat-sidebar-item is-editing"
                        onSubmit={(e) => handleSaveRename(conv.id, e)}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') handleCancelRename(e)
                          }}
                          autoFocus
                          maxLength={60}
                        />
                        <button type="submit" title="Save" className="chat-sidebar-item-btn">✓</button>
                        <button type="button" onClick={handleCancelRename} title="Cancel" className="chat-sidebar-item-btn">✕</button>
                      </form>
                    )
                  }

                  if (isDeleting) {
                    return (
                      <div key={conv.id} className="chat-sidebar-item is-deleting" onClick={(e) => e.stopPropagation()}>
                        <span className="chat-sidebar-confirm-text">Delete?</span>
                        <button
                          type="button"
                          className="chat-sidebar-confirm-btn danger"
                          onClick={(e) => handleConfirmDelete(conv.id, e)}
                        >
                          Yes
                        </button>
                        <button
                          type="button"
                          className="chat-sidebar-confirm-btn"
                          onClick={handleCancelDelete}
                        >
                          No
                        </button>
                      </div>
                    )
                  }

                  return (
                    <div
                      key={conv.id}
                      className={`chat-sidebar-item ${isActive ? 'is-active' : ''}`}
                      onClick={() => {
                        onSelectConversation(conv.id)
                        onCloseMobile()
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          onSelectConversation(conv.id)
                          onCloseMobile()
                        }
                      }}
                    >
                      <span className="chat-sidebar-item-title" title={conv.title}>
                        {conv.title || 'New Conversation'}
                      </span>

                      <div className="chat-sidebar-item-actions">
                        <button
                          type="button"
                          className="chat-sidebar-action-btn"
                          title="Rename"
                          onClick={(e) => handleStartRename(conv, e)}
                          aria-label="Rename conversation"
                        >
                          ✎
                        </button>
                        <button
                          type="button"
                          className="chat-sidebar-action-btn danger"
                          title="Delete"
                          onClick={(e) => handleDeleteClick(conv.id, e)}
                          aria-label="Delete conversation"
                        >
                          🗑
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )
          })
        )}
      </div>
    </aside>
  )
}

export default ConversationSidebar
