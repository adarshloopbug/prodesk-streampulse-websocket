import { io } from 'socket.io-client';

const BACKEND_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

let socket = null;
const eventListeners = new Set();

/**
 * Creates and dispatches a structured packet object to all registered inspector listeners.
 * @param {'OUTGOING' | 'INCOMING'} direction - Traffic flow direction
 * @param {string} event - Socket event name
 * @param {any} payload - Event payload data
 * @param {object} [metadata={}] - Optional metadata
 */
function logPacket(direction, event, payload, metadata = {}) {
  const packet = {
    id: `pkt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    timestamp: new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      fractionalSecondDigits: 3,
    }),
    direction,
    event,
    payload,
    ...metadata,
  };

  eventListeners.forEach((listener) => {
    try {
      listener(packet);
    } catch (err) {
      console.error('Error in packet listener:', err);
    }
  });
}

/**
 * Subscribes a listener callback to the real-time WebSocket packet stream.
 * @param {Function} callback - Callback invoked on each socket packet
 * @returns {Function} Unsubscribe function
 */
export function subscribeToPipelineLogs(callback) {
  eventListeners.add(callback);
  return () => eventListeners.delete(callback);
}

/**
 * Initializes and configures the Socket.io client instance with pipeline logging hooks.
 * @returns {import('socket.io-client').Socket} Initialized socket instance
 */
export function initSocket() {
  if (socket && socket.connected) {
    return socket;
  }

  if (socket) {
    socket.disconnect();
  }

  socket = io(BACKEND_URL, {
    transports: ['websocket', 'polling'],
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
  });

  // Attach pipeline inspection loggers to socket-level events
  socket.on('connect', () => {
    logPacket('INCOMING', 'connect', {
      socketId: socket.id,
      transport: socket.io.engine.transport.name,
      connected: true,
    });
  });

  socket.on('disconnect', (reason) => {
    logPacket('INCOMING', 'disconnect', { reason });
  });

  socket.on('connect_error', (error) => {
    logPacket('INCOMING', 'connect_error', { message: error.message });
  });

  socket.on('connection_acknowledged', (data) => {
    logPacket('INCOMING', 'connection_acknowledged', data);
  });

  socket.on('receive_message', (data) => {
    logPacket('INCOMING', 'receive_message', data);
  });

  socket.on('room_history', (data) => {
    logPacket('INCOMING', 'room_history', { room: data.room, messageCount: data.messages?.length });
  });

  socket.on('room_users_updated', (data) => {
    logPacket('INCOMING', 'room_users_updated', data);
  });

  socket.on('user_typing', (data) => {
    logPacket('INCOMING', 'user_typing', data);
  });

  socket.on('user_stop_typing', (data) => {
    logPacket('INCOMING', 'user_stop_typing', data);
  });

  return socket;
}

/**
 * Returns the active socket instance, initializing one if not already created.
 * @returns {import('socket.io-client').Socket} Active socket instance
 */
export function getSocket() {
  if (!socket) {
    return initSocket();
  }
  return socket;
}

/**
 * Emits a room join request payload with user identity.
 * @param {object} params
 * @param {string} params.username - User handle
 * @param {string} params.avatar - User avatar emoji
 * @param {string} params.roomId - Target room ID
 */
export function joinRoom({ username, avatar, roomId }) {
  const s = getSocket();
  const payload = { username, avatar, roomId };
  logPacket('OUTGOING', 'join_room', payload);
  s.emit('join_room', payload);
}

/**
 * Emits a chat message payload to the active room.
 * @param {object} params
 * @param {string} params.content - Message text content
 * @param {string} params.room - Target room ID
 */
export function sendMessage({ content, room }) {
  const s = getSocket();
  const payload = { content, room };
  logPacket('OUTGOING', 'send_message', payload);
  s.emit('send_message', payload);
}

/**
 * Emits a start typing notification for the active room.
 * @param {object} params
 * @param {string} params.room - Room ID where typing began
 */
export function startTyping({ room }) {
  const s = getSocket();
  const payload = { room };
  logPacket('OUTGOING', 'typing_start', payload);
  s.emit('typing_start', payload);
}

/**
 * Emits a stop typing notification for the active room.
 * @param {object} params
 * @param {string} params.room - Room ID where typing ceased
 */
export function stopTyping({ room }) {
  const s = getSocket();
  const payload = { room };
  logPacket('OUTGOING', 'typing_stop', payload);
  s.emit('typing_stop', payload);
}

/**
 * Measures round-trip latency via a ping_check socket handshake.
 * @param {Function} [callback] - Invoked with latency in milliseconds, or null if disconnected
 */
export function measurePing(callback) {
  const s = getSocket();
  if (!s || !s.connected) {
    if (callback) callback(null);
    return;
  }
  const start = Date.now();
  s.emit('ping_check', start, () => {
    const latency = Date.now() - start;
    if (callback) callback(latency);
  });
}

