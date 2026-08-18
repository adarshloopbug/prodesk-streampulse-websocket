import React, { useState, useRef, useEffect } from 'react';
import { Hash, Send, Volume2, VolumeX, Terminal, Sparkles, Trash2 } from 'lucide-react';
import MessageItem from './MessageItem';
import TypingIndicator from './TypingIndicator';

export default function ChatArea({
  activeRoom = 'general',
  channels = [],
  messages = [],
  typingUsers = [],
  currentUser = null,
  onSendMessage,
  onTypingStart,
  onTypingStop,
  onClearRoomMessages,
  onReact,
  soundEnabled,
  onToggleSound,
  onToggleInspector,
  isInspectorOpen,
}) {
  const [inputText, setInputText] = useState('');
  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const isTypingRef = useRef(false);

  const currentChannel = channels.find((c) => c.id === activeRoom) || {
    id: activeRoom,
    name: activeRoom,
    description: 'Channel communication room',
  };

  // Auto scroll to bottom when new messages or typing updates appear
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typingUsers]);

  // Handle typing detection with debouncing
  const handleInputChange = (e) => {
    const val = e.target.value;
    setInputText(val);

    if (val.trim().length > 0) {
      if (!isTypingRef.current) {
        isTypingRef.current = true;
        onTypingStart();
      }

      // Reset debounce timer
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      typingTimeoutRef.current = setTimeout(() => {
        isTypingRef.current = false;
        onTypingStop();
      }, 1500);
    } else {
      if (isTypingRef.current) {
        isTypingRef.current = false;
        onTypingStop();
      }
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed) return;

    // Send message payload
    onSendMessage(trimmed);
    setInputText('');

    // Clear typing state immediately
    if (isTypingRef.current) {
      isTypingRef.current = false;
      onTypingStop();
    }
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleFormSubmit(e);
    }
  };

  const handleAddEmoji = (emoji) => {
    setInputText((prev) => prev + emoji);
  };

  return (
    <main className="chat-main">
      {/* Header */}
      <header className="chat-header">
        <div className="chat-header-info">
          <div className="chat-header-title">
            <Hash size={20} color="#38bdf8" />
            <span>{currentChannel.name || activeRoom}</span>
          </div>
          <div className="chat-header-desc">{currentChannel.description}</div>
        </div>

        <div className="chat-header-actions">
          <button
            type="button"
            className={`btn-pill ${soundEnabled ? 'active' : ''}`}
            onClick={onToggleSound}
            title={soundEnabled ? 'Mute Audio Effects' : 'Enable Audio Effects'}
          >
            {soundEnabled ? <Volume2 size={14} color="#38bdf8" /> : <VolumeX size={14} />}
            <span>SFX</span>
          </button>

          <button
            type="button"
            className={`btn-pill ${isInspectorOpen ? 'active' : ''}`}
            onClick={onToggleInspector}
            title="Inspect Live WebSocket Traffic"
          >
            <Terminal size={14} color={isInspectorOpen ? '#38bdf8' : undefined} />
            <span>Inspector</span>
          </button>

          <button
            type="button"
            className="btn-pill"
            onClick={onClearRoomMessages}
            title="Clear Chat View"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </header>

      {/* Message Feed */}
      <div className="messages-container" id="messages-feed">
        <div className="channel-welcome-banner">
          <h2>Welcome to #{currentChannel.name || activeRoom}</h2>
          <p>{currentChannel.description || 'This channel is routed via isolated Socket.io room pipelines.'}</p>
        </div>

        {messages.map((msg) => (
          <MessageItem
            key={msg.id}
            message={msg}
            currentUserId={currentUser?.socketId}
            currentUsername={currentUser?.username}
            onReact={onReact}
          />
        ))}

        <div ref={messagesEndRef} />
      </div>

      {/* Phase 2: Live Typing Indicator */}
      <TypingIndicator typingUsers={typingUsers} />

      {/* Message Input Bar */}
      <div className="chat-input-wrapper">
        <form className="chat-input-form" onSubmit={handleFormSubmit}>
          <input
            id="chat-message-input"
            type="text"
            className="chat-text-input"
            placeholder={`Message #${currentChannel.name || activeRoom} as [${currentUser?.username || 'User'}]...`}
            value={inputText}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            autoComplete="off"
          />

          <div className="quick-emojis">
            {['🔥', '🚀', '👍', '⚡', '💡'].map((em) => (
              <button
                key={em}
                type="button"
                className="emoji-btn"
                onClick={() => handleAddEmoji(em)}
                title={`Add ${em}`}
              >
                {em}
              </button>
            ))}
          </div>

          <button
            type="submit"
            id="send-message-btn"
            className="send-btn"
            disabled={!inputText.trim()}
            title="Dispatch message payload (Enter)"
          >
            <Send size={16} />
          </button>
        </form>
      </div>
    </main>
  );
}
