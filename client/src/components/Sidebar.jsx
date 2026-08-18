import React from 'react';
import { Hash, Users, Terminal, LogOut } from 'lucide-react';

/**
 * Checks if a roster user matches the current session user.
 * @param {object} user
 * @param {object} currentUser
 * @returns {boolean}
 */
function isSelfUser(user, currentUser) {
  if (!user || !currentUser) return false;
  return user.username === currentUser.username || (Boolean(user.socketId) && user.socketId === currentUser.socketId);
}

/**
 * Renders the persistent sidebar containing channels, active user roster, latency indicators, and user identity profile.
 */
export default function Sidebar({
  channels = [],
  activeRoom = 'general',
  onSelectRoom,
  roomUsers = [],
  connectionStatus = 'connected',
  ping = null,
  currentUser = null,
  onOpenIdentityModal,
  onToggleInspector,
  isInspectorOpen = false,
}) {
  const currentChannelObj = channels.find((c) => c.id === activeRoom) || { name: activeRoom };
  const isOnline = connectionStatus === 'connected';
  const pingDisplay = ping !== null ? `${ping}ms` : 'Live';

  return (
    <aside className="sidebar">
      {/* Brand Header */}
      <div className="sidebar-header">
        <div className="brand-badge">
          <div className="brand-logo-icon">⚡</div>
          <div className="brand-text">
            <h1>StreamPulse</h1>
            <p>Socket.io Pipeline</p>
          </div>
        </div>

        <div
          className={`connection-status-pill ${!isOnline ? 'disconnected' : ''}`}
          title="WebSocket Handshake Status"
        >
          <span className="ping-dot"></span>
          <span>{isOnline ? pingDisplay : 'Offline'}</span>
        </div>
      </div>

      <div className="sidebar-content">
        {/* Phase 3: Channel Segregation */}
        <div>
          <div className="section-label">
            <span>Channels ({channels.length})</span>
            <Hash size={13} />
          </div>

          <div className="channel-list">
            {channels.map((channel) => {
              const isActive = channel.id === activeRoom;
              return (
                <button
                  key={channel.id}
                  id={`channel-btn-${channel.id}`}
                  className={`channel-btn ${isActive ? 'active' : ''}`}
                  onClick={() => onSelectRoom(channel.id)}
                >
                  <Hash size={16} className="channel-icon" color={isActive ? '#38bdf8' : '#94a3b8'} />
                  <div className="channel-info">
                    <span className="channel-name">{channel.name}</span>
                  </div>
                  {isActive && <span className="channel-count-badge">{roomUsers.length} online</span>}
                </button>
              );
            })}
          </div>
        </div>

        {/* Phase 2: Active Room Users Roster */}
        <div>
          <div className="section-label">
            <span>#{currentChannelObj.name || activeRoom} Active ({roomUsers.length})</span>
            <Users size={13} />
          </div>

          <div className="user-roster-list">
            {roomUsers.length === 0 ? (
              <div style={{ fontSize: '12px', color: '#64748b', padding: '8px 10px' }}>No active users in room</div>
            ) : (
              roomUsers.map((user) => {
                const isYou = isSelfUser(user, currentUser);
                return (
                  <div key={user.socketId || user.username} className="user-roster-item">
                    <div className="user-avatar-badge">
                      {user.avatar || '👤'}
                      <span className="online-indicator"></span>
                    </div>
                    <span className="user-name-text">{user.username}</span>
                    {isYou && <span className="user-you-tag">YOU</span>}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Sidebar Footer / User Identity Card */}
      <div className="sidebar-footer">
        <div className="current-profile-pill">
          <div className="user-avatar-badge" style={{ width: '32px', height: '32px', fontSize: '16px' }}>
            {currentUser?.avatar || '⚡'}
            <span className="online-indicator"></span>
          </div>
          <div style={{ overflow: 'hidden' }}>
            <div
              style={{
                fontSize: '13px',
                fontWeight: '600',
                color: '#ffffff',
                textOverflow: 'ellipsis',
                overflow: 'hidden',
                whiteSpace: 'nowrap',
              }}
            >
              {currentUser?.username || 'Guest'}
            </div>
            <div style={{ fontSize: '10.5px', color: '#64748b', fontFamily: 'var(--font-mono)' }}>
              {currentUser?.socketId ? `ID: ${currentUser.socketId.slice(0, 6)}...` : 'Connecting...'}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            type="button"
            className={`sidebar-action-btn ${isInspectorOpen ? 'active' : ''}`}
            onClick={onToggleInspector}
            title="Toggle Live WebSocket Packet Inspector"
            style={{ color: isInspectorOpen ? '#38bdf8' : undefined }}
          >
            <Terminal size={15} />
          </button>
          <button
            type="button"
            className="sidebar-action-btn"
            onClick={onOpenIdentityModal}
            title="Switch Session Identity"
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </aside>
  );
}

