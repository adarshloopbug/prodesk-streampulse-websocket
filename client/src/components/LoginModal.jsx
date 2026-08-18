import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';

const AVATARS = ['⚡', '🚀', '💻', '🦊', '🤖', '👾', '🔥', '🧙‍♂️'];
const SUGGESTED_NAMES = ['Nakul', 'Sarah_Dev', 'Alex_Ops', 'QuantumCoder', 'CyberViper'];
const FALLBACK_CHANNELS = [
  { id: 'general', name: 'General' },
  { id: 'tech-support', name: 'Tech Support' },
];

/**
 * Initial session registration modal for choosing a username, avatar, and starting channel.
 */
export default function LoginModal({ isOpen, onJoin, defaultRoom = 'general', channels = [] }) {
  const [username, setUsername] = useState('');
  const [avatar, setAvatar] = useState('⚡');
  const [selectedRoom, setSelectedRoom] = useState(defaultRoom);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const availableChannels = channels.length > 0 ? channels : FALLBACK_CHANNELS;

  const handleSubmit = (e) => {
    e.preventDefault();
    const clean = username.trim();
    if (!clean) {
      setError('Please enter a unique username/identity');
      return;
    }
    if (clean.length < 2) {
      setError('Username must be at least 2 characters');
      return;
    }
    setError('');
    onJoin({
      username: clean,
      avatar,
      roomId: selectedRoom,
    });
  };

  return (
    <div className="modal-backdrop">
      <div className="identity-modal">
        <div className="modal-header">
          <div
            style={{
              display: 'inline-flex',
              padding: '10px',
              background: 'rgba(56, 189, 248, 0.12)',
              border: '1px solid rgba(56, 189, 248, 0.25)',
              borderRadius: '12px',
              marginBottom: '8px',
            }}
          >
            <Sparkles size={28} color="#38bdf8" />
          </div>
          <h2>Join Live Stream</h2>
          <p>Choose your username and avatar to enter real-time chat</p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {/* Avatar Selector */}
          <div className="input-group">
            <label className="input-label">Select Avatar Icon</label>
            <div className="avatar-selector">
              {AVATARS.map((av) => (
                <button
                  key={av}
                  type="button"
                  className={`avatar-opt-btn ${avatar === av ? 'active' : ''}`}
                  onClick={() => setAvatar(av)}
                  title={`Avatar ${av}`}
                >
                  {av}
                </button>
              ))}
            </div>
          </div>

          {/* Username Input */}
          <div className="input-group">
            <label className="input-label" htmlFor="username-input">
              User Identifier / Handle
            </label>
            <input
              id="username-input"
              type="text"
              className="modal-text-input"
              placeholder="e.g. Nakul, Alex, DevGuru"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (error) setError('');
              }}
              autoFocus
              maxLength={24}
            />
            {error && <span style={{ color: '#f43f5e', fontSize: '12px' }}>{error}</span>}

            {/* Quick Suggestions */}
            <div className="quick-name-tags">
              <span style={{ fontSize: '11px', color: '#64748b' }}>Try:</span>
              {SUGGESTED_NAMES.map((name) => (
                <button
                  key={name}
                  type="button"
                  className="quick-name-tag"
                  onClick={() => {
                    setUsername(name);
                    setError('');
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>

          {/* Initial Channel Selection */}
          <div className="input-group">
            <label className="input-label">Starting Room</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              {availableChannels.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setSelectedRoom(ch.id)}
                  style={{
                    padding: '9px 12px',
                    borderRadius: '8px',
                    border: '1px solid',
                    borderColor: selectedRoom === ch.id ? 'var(--blue-primary)' : 'var(--border-subtle)',
                    background: selectedRoom === ch.id ? 'rgba(56, 189, 248, 0.14)' : 'rgba(255,255,255,0.03)',
                    color: selectedRoom === ch.id ? '#ffffff' : 'var(--text-muted)',
                    fontSize: '12.5px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <span style={{ color: selectedRoom === ch.id ? '#38bdf8' : 'inherit', opacity: 0.8 }}>#</span>
                  <span>{ch.name || ch.id}</span>
                </button>
              ))}
            </div>
          </div>

          <button type="submit" className="modal-submit-btn">
            Join Chat Room →
          </button>
        </form>
      </div>
    </div>
  );
}

