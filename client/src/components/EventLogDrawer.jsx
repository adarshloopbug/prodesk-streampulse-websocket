import React, { useState } from 'react';
import { Terminal, Trash2, X, Search } from 'lucide-react';

/**
 * Evaluates whether a packet matches the search query.
 * @param {object} packet
 * @param {string} searchLower - Lowercase search term
 * @returns {boolean}
 */
function matchesPacketFilter(packet, searchLower) {
  if (!searchLower) return true;
  return (
    packet.event?.toLowerCase().includes(searchLower) ||
    packet.direction?.toLowerCase().includes(searchLower) ||
    JSON.stringify(packet.payload || {}).toLowerCase().includes(searchLower)
  );
}

/**
 * Slide-over drawer component displaying live WebSocket frames and JSON payloads.
 */
export default function EventLogDrawer({ isOpen, onClose, packets = [], onClearLogs }) {
  const [filterText, setFilterText] = useState('');

  if (!isOpen) return null;

  const searchLower = filterText.trim().toLowerCase();
  const filteredPackets = packets.filter((pkt) => matchesPacketFilter(pkt, searchLower));

  return (
    <aside className="inspector-drawer">
      <div className="inspector-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Terminal size={17} color="#38bdf8" />
          <h2 style={{ fontSize: '14px', fontWeight: '700', color: '#ffffff' }}>WebSocket Pipeline Inspector</h2>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            className="sidebar-action-btn"
            onClick={onClearLogs}
            title="Clear Event Log"
            style={{ width: '28px', height: '28px' }}
          >
            <Trash2 size={13} />
          </button>
          <button
            type="button"
            className="sidebar-action-btn"
            onClick={onClose}
            title="Close Inspector"
            style={{ width: '28px', height: '28px' }}
          >
            <X size={14} />
          </button>
        </div>
      </div>

      <div style={{ padding: '8px 14px', borderBottom: '1px solid var(--border-subtle)' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            background: '#090d16',
            padding: '6px 10px',
            borderRadius: '6px',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <Search size={12} color="#64748b" />
          <input
            type="text"
            placeholder="Filter events or payloads..."
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#fff',
              fontSize: '11px',
              outline: 'none',
              width: '100%',
              fontFamily: 'var(--font-mono)',
            }}
          />
        </div>
      </div>

      <div className="inspector-logs">
        {filteredPackets.length === 0 ? (
          <div style={{ color: '#64748b', textAlign: 'center', marginTop: '40px' }}>
            No socket packets recorded yet.
          </div>
        ) : (
          filteredPackets.map((pkt) => {
            const isOutgoing = pkt.direction === 'OUTGOING';
            return (
              <div key={pkt.id} className="packet-card">
                <div className="packet-meta">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span className={`direction-badge ${isOutgoing ? 'outgoing' : 'incoming'}`}>
                      {isOutgoing ? '▲ OUT' : '▼ IN'}
                    </span>
                    <span className="event-name">{pkt.event}</span>
                  </div>
                  <span style={{ fontSize: '10px', color: '#64748b' }}>{pkt.timestamp}</span>
                </div>
                <pre className="packet-json">
                  {JSON.stringify(pkt.payload, null, 2)}
                </pre>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}

