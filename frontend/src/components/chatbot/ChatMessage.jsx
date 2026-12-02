
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism'

function ChatMessage({ message }) {
  const isUser = message.sender === 'user'

  return (
    <article
      className={`chat-message chat-message-${message.sender}`}
    >
      {!isUser && (
        <span className="chat-message-avatar" aria-hidden="true">
          AI
        </span>
      )}

      <div className="chat-message-content">
        <span className="chat-message-author">
          {isUser ? 'You' : 'Lead Pilot AI'}
        </span>

        <div className="chat-message-text">
          {isUser ? (
            <p>{message.text}</p>
          ) : (
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                code({ className, children, ...props }) {
                  const match = /language-(\w+)/.exec(className || '')
                  const code = String(children).replace(/\n$/, '')
                  const isBlock = Boolean(match) || String(children).includes('\n')

                  return isBlock ? (
                    <SyntaxHighlighter
                      style={oneDark}
                      language={match?.[1] || 'text'}
                      PreTag="div"
                    >
                      {code}
                    </SyntaxHighlighter>
                  ) : (
                    <code className="chat-inline-code" {...props}>
                      {children}
                    </code>
                  )
                },

                a({ href, children, ...props }) {
                  return (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      {...props}
                    >
                      {children}
                    </a>
                  )
                },
              }}
            >
              {message.text}
            </ReactMarkdown>
          )}
          {!isUser && message.streaming && (
            <span className="chat-stream-caret" aria-hidden="true" />
          )}
        </div>
      </div>
    </article>
  )
}

export default ChatMessage