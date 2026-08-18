import React from 'react';

/**
 * Formats a friendly status string based on the active typing users list.
 * @param {Array<{ username: string, socketId?: string }>} typingUsers
 * @returns {string} Formatted typing text
 */
function formatTypingText(typingUsers) {
  if (!typingUsers || typingUsers.length === 0) return '';
  if (typingUsers.length === 1) {
    return `${typingUsers[0].username} is typing...`;
  }
  if (typingUsers.length === 2) {
    return `${typingUsers[0].username} and ${typingUsers[1].username} are typing...`;
  }
  return `${typingUsers[0].username} and ${typingUsers.length - 1} others are typing...`;
}

/**
 * Renders the real-time typing status bar with animated bouncing dots.
 */
export default function TypingIndicator({ typingUsers = [] }) {
  if (!typingUsers || typingUsers.length === 0) {
    return <div className="typing-bar" style={{ opacity: 0 }} aria-hidden="true">&nbsp;</div>;
  }

  const statusText = formatTypingText(typingUsers);

  return (
    <div className="typing-bar" role="status" aria-live="polite">
      <span className="typing-dots">
        <span className="typing-dot"></span>
        <span className="typing-dot"></span>
        <span className="typing-dot"></span>
      </span>
      <span>{statusText}</span>
    </div>
  );
}

