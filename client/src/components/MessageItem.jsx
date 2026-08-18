import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';

const REACTION_EMOJIS = ['❤️', '👍', '🔥'];

/**
 * Formats a message timestamp into a locale time string.
 * @param {string|number} timestamp
 * @param {boolean} [includeSeconds=true]
 * @returns {string}
 */
function formatMessageTime(timestamp, includeSeconds = true) {
  if (!timestamp) return '';
  const options = {
    hour: '2-digit',
    minute: '2-digit',
    ...(includeSeconds ? { second: '2-digit' } : {}),
  };
  return new Date(timestamp).toLocaleTimeString([], options);
}

/**
 * Renders individual chat message row (system notification or user speech bubble).
 */
export default function MessageItem({ message, currentUserId, currentUsername, onReact }) {
  const [copied, setCopied] = useState(false);
  const [showReactions, setShowReactions] = useState(false);

  // Render System Notification Row
  if (message.type === 'system') {
    return (
      <div className="message-system-row">
        <div className="system-pill">
          <span>{message.avatar || 'ℹ️'}</span>
          <span>{message.content}</span>
          <span style={{ fontSize: '10px', color: '#64748b', fontFamily: 'var(--font-mono)' }}>
            {formatMessageTime(message.timestamp, false)}
          </span>
        </div>
      </div>
    );
  }

  const isSelf = message.username === currentUsername || message.socketId === currentUserId;
  const timeFormatted = formatMessageTime(message.timestamp, true);

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className={`message-row ${isSelf ? 'is-self' : ''}`} id={`msg-${message.id}`}>
      <div className="message-avatar" title={message.username}>
        {message.avatar || '👤'}
      </div>

      <div className="message-content-box">
        <div className="message-meta">
          <span className={`message-sender ${isSelf ? 'is-self' : ''}`}>
            [{message.username}]
          </span>
          {isSelf && <span className="user-you-tag">YOU</span>}
          <span className="message-time">{timeFormatted}</span>
        </div>

        <div
          className="message-bubble"
          onMouseEnter={() => setShowReactions(true)}
          onMouseLeave={() => setShowReactions(false)}
        >
          {message.content}

          {/* Floating actions on hover */}
          <div
            style={{
              position: 'absolute',
              top: '-12px',
              right: '10px',
              display: showReactions ? 'flex' : 'none',
              alignItems: 'center',
              gap: '4px',
              background: '#151f33',
              border: '1px solid rgba(56, 189, 248, 0.3)',
              borderRadius: '6px',
              padding: '2px 5px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
              zIndex: 2,
            }}
          >
            <button
              type="button"
              onClick={handleCopy}
              title="Copy message"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#38bdf8',
                cursor: 'pointer',
                display: 'flex',
                padding: '2px',
              }}
            >
              {copied ? <Check size={13} color="#38bdf8" /> : <Copy size={13} />}
            </button>
            {REACTION_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => onReact && onReact(message.id, emoji)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '12px',
                  padding: '1px 2px',
                }}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

