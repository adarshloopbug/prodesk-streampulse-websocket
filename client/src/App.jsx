import React, { useState, useEffect, useRef, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  initSocket,
  getSocket,
  joinRoom,
  sendMessage,
  startTyping,
  stopTyping,
  measurePing,
  subscribeToPipelineLogs,
} from './socket/socket';
import { sfx } from './utils/audio';
import Sidebar from './components/Sidebar';
import ChatArea from './components/ChatArea';
import EventLogDrawer from './components/EventLogDrawer';
import LoginModal from './components/LoginModal';

const STORAGE_USER_KEY = 'streampulse_user';
const PING_INTERVAL_MS = 4000;
const MAX_PACKETS_LOGGED = 150;

const DEFAULT_CHANNELS = [
  { id: 'general', name: 'General Chat', description: 'Global community channel for general discussions' },
  { id: 'tech-support', name: 'Tech Support', description: 'Assistance for debugging and technical issues' },
  { id: 'live-trading', name: 'Live Trading', description: 'Real-time market discussions, crypto and equities' },
  { id: 'random-dev', name: 'Random & Memes', description: 'Off-topic banter and developer memes' },
];

const INITIAL_ROOM_MESSAGES = {
  general: [],
  'tech-support': [],
  'live-trading': [],
  'random-dev': [],
};

/**
 * Loads previously persisted user session from sessionStorage.
 * @returns {object|null}
 */
function loadSavedUser() {
  try {
    const saved = sessionStorage.getItem(STORAGE_USER_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch (err) {
    console.error('Failed to load user from session storage:', err);
    return null;
  }
}

/**
 * Saves or clears user session in sessionStorage.
 * @param {object|null} user
 */
function saveUserSession(user) {
  try {
    if (user) {
      sessionStorage.setItem(STORAGE_USER_KEY, JSON.stringify(user));
    } else {
      sessionStorage.removeItem(STORAGE_USER_KEY);
    }
  } catch (err) {
    console.error('Failed to save user session:', err);
  }
}

/**
 * Safe trigger for particle confetti effects.
 * @param {object} options
 */
function triggerConfetti(options = {}) {
  try {
    confetti({
      particleCount: 50,
      spread: 60,
      origin: { y: 0.8 },
      ...options,
    });
  } catch (e) {
    // Non-critical visual effect error fallback
  }
}

/**
 * Root Application component orchestrating real-time state, socket event streams, audio cues, and modals.
 */
export default function App() {
  // Session Identity State
  const [currentUser, setCurrentUser] = useState(loadSavedUser);
  const [isIdentityModalOpen, setIsIdentityModalOpen] = useState(!currentUser);

  // Connection & Latency State
  const [connectionStatus, setConnectionStatus] = useState('connecting');
  const [ping, setPing] = useState(null);

  // Channel & Room State
  const [channels, setChannels] = useState(DEFAULT_CHANNELS);
  const [activeRoom, setActiveRoom] = useState('general');
  const [roomUsers, setRoomUsers] = useState([]);

  // Messages per room
  const [messagesByRoom, setMessagesByRoom] = useState(INITIAL_ROOM_MESSAGES);

  // Typing state for current active room: array of { username, socketId }
  const [typingUsers, setTypingUsers] = useState([]);

  // Packet Inspector state
  const [packets, setPackets] = useState([]);
  const [isInspectorOpen, setIsInspectorOpen] = useState(false);

  // Audio SFX state
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Socket instance reference
  const socketRef = useRef(null);

  // Subscribe to raw packet stream for live pipeline inspection
  useEffect(() => {
    const unsubscribe = subscribeToPipelineLogs((packet) => {
      setPackets((prev) => [packet, ...prev.slice(0, MAX_PACKETS_LOGGED)]);
    });
    return () => unsubscribe();
  }, []);

  // Initialize and attach Socket.io event listeners
  useEffect(() => {
    const socket = initSocket();
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnectionStatus('connected');
      console.log('⚡ Socket connected to server. Socket ID:', socket.id);

      // Update current user's socket ID and persist
      setCurrentUser((prev) => {
        if (prev) {
          const updated = { ...prev, socketId: socket.id };
          saveUserSession(updated);
          return updated;
        }
        return prev;
      });

      // If user identity is already saved, rejoin active room
      if (currentUser) {
        joinRoom({
          username: currentUser.username,
          avatar: currentUser.avatar,
          roomId: activeRoom,
        });
      }
    });

    socket.on('disconnect', (reason) => {
      console.log('❌ Socket disconnected:', reason);
      setConnectionStatus('disconnected');
      setPing(null);
    });

    socket.on('connect_error', (err) => {
      console.warn('⚠️ Socket connection error:', err.message);
      setConnectionStatus('disconnected');
    });

    socket.on('connection_acknowledged', (data) => {
      console.log('✅ Connection Acknowledged by Server:', data);
      if (data.availableRooms && data.availableRooms.length > 0) {
        setChannels(data.availableRooms);
      }
    });

    // Phase 1, 2, 3: Receive incoming message broadcast
    socket.on('receive_message', (payload) => {
      const targetRoom = payload.room || 'general';

      setMessagesByRoom((prev) => ({
        ...prev,
        [targetRoom]: [...(prev[targetRoom] || []), payload],
      }));

      // Play audio notification
      if (payload.type === 'system') {
        sfx.playPresence();
      } else if (payload.username !== currentUser?.username) {
        sfx.playReceive();
      }
    });

    // Room message history preload
    socket.on('room_history', ({ room, messages }) => {
      setMessagesByRoom((prev) => ({
        ...prev,
        [room]: messages || [],
      }));
    });

    // Active users in room
    socket.on('room_users_updated', ({ room, users }) => {
      if (room === activeRoom) {
        setRoomUsers(users || []);
      }
    });

    // Phase 2: Typing indicator events
    socket.on('user_typing', ({ socketId, username, room }) => {
      if (room === activeRoom) {
        setTypingUsers((prev) => {
          if (prev.some((u) => u.socketId === socketId || u.username === username)) {
            return prev;
          }
          return [...prev, { socketId, username }];
        });
      }
    });

    socket.on('user_stop_typing', ({ socketId, username, room }) => {
      if (room === activeRoom) {
        setTypingUsers((prev) => prev.filter((u) => u.socketId !== socketId && u.username !== username));
      }
    });

    return () => {
      socket.off('connect');
      socket.off('disconnect');
      socket.off('connect_error');
      socket.off('connection_acknowledged');
      socket.off('receive_message');
      socket.off('room_history');
      socket.off('room_users_updated');
      socket.off('user_typing');
      socket.off('user_stop_typing');
    };
  }, [activeRoom, currentUser?.username]);

  // Periodic ping measurement
  useEffect(() => {
    const interval = setInterval(() => {
      if (connectionStatus === 'connected') {
        measurePing((latency) => {
          if (latency !== null) {
            setPing(latency);
          }
        });
      }
    }, PING_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [connectionStatus]);

  // Handle Session Identity Submission
  const handleJoinIdentity = ({ username, avatar, roomId }) => {
    const socket = getSocket();
    const newUser = {
      username,
      avatar,
      socketId: socket.id || 'temp-id',
    };
    setCurrentUser(newUser);
    saveUserSession(newUser);
    setActiveRoom(roomId);
    setIsIdentityModalOpen(false);

    // Emit room join with identity
    joinRoom({
      username,
      avatar,
      roomId,
    });

    // Celebrate connection with confetti!
    triggerConfetti({
      particleCount: 50,
      spread: 60,
      origin: { y: 0.8 },
    });
  };

  // Phase 3: Channel Switching with Room Isolation
  const handleSelectRoom = (newRoomId) => {
    if (newRoomId === activeRoom) return;

    setActiveRoom(newRoomId);
    setTypingUsers([]); // Clear typing state from previous room

    if (currentUser) {
      joinRoom({
        username: currentUser.username,
        avatar: currentUser.avatar,
        roomId: newRoomId,
      });
    }
  };

  // Phase 1 & 2: Send Message Handler
  const handleSendMessage = (content) => {
    if (!content.trim()) return;

    if (!currentUser) {
      setIsIdentityModalOpen(true);
      return;
    }

    // Play send audio feedback
    sfx.playSend();

    // Send payload via socket pipeline
    sendMessage({
      content,
      room: activeRoom,
    });

    if (content.includes('/celebrate') || content.includes('🎉')) {
      triggerConfetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } });
    }
  };

  // Typing event triggers
  const handleTypingStart = useCallback(() => {
    startTyping({ room: activeRoom });
  }, [activeRoom]);

  const handleTypingStop = useCallback(() => {
    stopTyping({ room: activeRoom });
  }, [activeRoom]);

  const handleClearRoomMessages = () => {
    setMessagesByRoom((prev) => ({
      ...prev,
      [activeRoom]: [],
    }));
  };

  const handleToggleSound = () => {
    const nextState = sfx.toggle();
    setSoundEnabled(nextState);
  };

  const handleClearLogs = () => {
    setPackets([]);
  };

  return (
    <div className="app-container">
      {/* Session Identity Prompt Modal */}
      <LoginModal
        isOpen={isIdentityModalOpen}
        onJoin={handleJoinIdentity}
        defaultRoom={activeRoom}
        channels={channels}
      />

      {/* Sidebar: Channels, Online Roster, Latency, Profile */}
      <Sidebar
        channels={channels}
        activeRoom={activeRoom}
        onSelectRoom={handleSelectRoom}
        roomUsers={roomUsers}
        connectionStatus={connectionStatus}
        ping={ping}
        currentUser={currentUser}
        onOpenIdentityModal={() => setIsIdentityModalOpen(true)}
        onToggleInspector={() => setIsInspectorOpen((prev) => !prev)}
        isInspectorOpen={isInspectorOpen}
      />

      {/* Main Chat Interface */}
      <ChatArea
        activeRoom={activeRoom}
        channels={channels}
        messages={messagesByRoom[activeRoom] || []}
        typingUsers={typingUsers}
        currentUser={currentUser}
        onSendMessage={handleSendMessage}
        onTypingStart={handleTypingStart}
        onTypingStop={handleTypingStop}
        onClearRoomMessages={handleClearRoomMessages}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        onToggleInspector={() => setIsInspectorOpen((prev) => !prev)}
        isInspectorOpen={isInspectorOpen}
      />

      {/* Live WebSocket Packet Pipeline Inspector Drawer */}
      <EventLogDrawer
        isOpen={isInspectorOpen}
        onClose={() => setIsInspectorOpen(false)}
        packets={packets}
        onClearLogs={handleClearLogs}
      />
    </div>
  );
}

