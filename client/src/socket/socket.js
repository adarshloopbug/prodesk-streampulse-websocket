import { io } from 'socket.io-client';

const BACKEND_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

let socket = null;
const eventListeners = new Set();

// Helper to notify registered inspector / event listeners
function logPacket(direction, event, payload, metadata = {}) {
  const packet = {
    id: `pkt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', fractionalSecondDigits: 3 }),
    direction, // 'OUTGOING' | 'INCOMING'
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

export function subscribeToPipelineLogs(callback) {
  eventListeners.add(callback);
  return () => eventListeners.delete(callback);
}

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

  // Track socket-level events for pipeline inspection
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

export function getSocket() {
  if (!socket) {
    return initSocket();
  }
  return socket;
}

export function joinRoom({ username, avatar, roomId }) {
  const s = getSocket();
  const payload = { username, avatar, roomId };
  logPacket('OUTGOING', 'join_room', payload);
  s.emit('join_room', payload);
}

export function sendMessage({ content, room }) {
  const s = getSocket();
  const payload = { content, room };
  logPacket('OUTGOING', 'send_message', payload);
  s.emit('send_message', payload);
}

export function startTyping({ room }) {
  const s = getSocket();
  const payload = { room };
  logPacket('OUTGOING', 'typing_start', payload);
  s.emit('typing_start', payload);
}

export function stopTyping({ room }) {
  const s = getSocket();
  const payload = { room };
  logPacket('OUTGOING', 'typing_stop', payload);
  s.emit('typing_stop', payload);
}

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
