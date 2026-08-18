import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';

const app = express();
const PORT = process.env.PORT || 5000;

// Enable CORS for all routes
app.use(cors());
app.use(express.json());

const server = http.createServer(app);

// Initialize Socket.io with permissive CORS for development
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
    credentials: true,
  },
  pingTimeout: 60000,
  pingInterval: 25000,
});

// In-memory data store for channels, active users, and message history
const CHANNELS = [
  { id: 'general', name: 'General Chat', description: 'Global community channel for general discussions' },
  { id: 'tech-support', name: 'Tech Support', description: 'Assistance for debugging and technical issues' },
  { id: 'live-trading', name: 'Live Trading', description: 'Real-time market discussions, crypto and equities' },
  { id: 'random-dev', name: 'Random & Memes', description: 'Off-topic banter and developer memes' },
];

// Active sessions mapped by socket.id -> { id, username, avatar, currentRoom, joinedAt }
const connectedUsers = new Map();

// Message history per room (keeps last 100 messages per room)
const roomMessages = {
  general: [],
  'tech-support': [],
  'live-trading': [],
  'random-dev': [],
};

// Seed a welcoming system message for each room
CHANNELS.forEach((channel) => {
  if (!roomMessages[channel.id]) {
    roomMessages[channel.id] = [];
  }
  roomMessages[channel.id].push({
    id: `sys-welcome-${channel.id}`,
    type: 'system',
    username: 'System Pipeline',
    avatar: '🤖',
    content: `Welcome to #${channel.name}! Channel initialized on bidirectional WebSocket pipeline.`,
    room: channel.id,
    timestamp: new Date().toISOString(),
  });
});

// HTTP REST endpoints for health check and observability
app.get('/', (req, res) => {
  res.json({
    status: 'online',
    service: 'Socket.io Bidirectional Communication Server',
    connectedClients: connectedUsers.size,
    channels: CHANNELS.map((c) => ({
      ...c,
      activeUsers: Array.from(connectedUsers.values()).filter((u) => u.currentRoom === c.id).length,
    })),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok', uptime: process.uptime(), timestamp: Date.now() });
});

app.get('/api/channels', (req, res) => {
  res.json(CHANNELS);
});

// Helper: Get list of active users in a specific room
function getUsersInRoom(roomId) {
  const users = [];
  for (const [socketId, user] of connectedUsers.entries()) {
    if (user.currentRoom === roomId) {
      users.push({
        socketId,
        username: user.username,
        avatar: user.avatar,
        joinedAt: user.joinedAt,
      });
    }
  }
  return users;
}

// Socket.io WebSocket Pipeline Event Orchestration
io.on('connection', (socket) => {
  const handshakeTime = new Date().toISOString();
  const transport = socket.conn.transport.name;
  console.log(`\n========================================`);
  console.log(`🔌 [WEBSOCKET HANDSHAKE] Client Connected!`);
  console.log(`   Socket ID   : ${socket.id}`);
  console.log(`   Transport   : ${transport}`);
  console.log(`   IP Address  : ${socket.handshake.address}`);
  console.log(`   Timestamp   : ${handshakeTime}`);
  console.log(`========================================\n`);

  // Phase 1: Emit instant handshake acknowledgment to the connected client
  socket.emit('connection_acknowledged', {
    socketId: socket.id,
    transport,
    serverTime: handshakeTime,
    availableRooms: CHANNELS,
    status: 'connected',
  });

  // Handle Latency / Ping tracking
  socket.on('ping_check', (timestamp, callback) => {
    if (typeof callback === 'function') {
      callback(timestamp);
    }
  });

  // Phase 2 & Phase 3: Session Identity Registration & Room Joining
  socket.on('join_room', ({ username, avatar, roomId }) => {
    const targetRoom = roomId || 'general';
    const cleanUsername = (username || 'Anonymous').trim().slice(0, 24);
    const userAvatar = avatar || '⚡';

    const previousUser = connectedUsers.get(socket.id);
    const previousRoom = previousUser ? previousUser.currentRoom : null;

    // Leave previous room if switching channels
    if (previousRoom && previousRoom !== targetRoom) {
      socket.leave(previousRoom);
      console.log(`🚪 [ROOM EXIT] Socket ${socket.id} (${cleanUsername}) left #${previousRoom}`);

      // Notify previous room
      const leavePayload = {
        id: `sys-leave-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        type: 'system',
        username: 'System',
        avatar: 'ℹ️',
        content: `[${cleanUsername}] switched to #${targetRoom}`,
        room: previousRoom,
        timestamp: new Date().toISOString(),
      };
      io.to(previousRoom).emit('receive_message', leavePayload);
      io.to(previousRoom).emit('room_users_updated', {
        room: previousRoom,
        users: getUsersInRoom(previousRoom).filter((u) => u.socketId !== socket.id),
      });
    }

    // Join target room
    socket.join(targetRoom);

    // Save session identity
    connectedUsers.set(socket.id, {
      socketId: socket.id,
      username: cleanUsername,
      avatar: userAvatar,
      currentRoom: targetRoom,
      joinedAt: new Date().toISOString(),
    });

    console.log(`📍 [ROOM JOIN] Socket ${socket.id} (${cleanUsername}) joined #${targetRoom}`);

    // Send recent message history of target room strictly to this user
    socket.emit('room_history', {
      room: targetRoom,
      messages: roomMessages[targetRoom] || [],
    });

    // Notify users in the room about the new user joining
    const joinPayload = {
      id: `sys-join-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      type: 'system',
      username: 'System',
      avatar: '🟢',
      content: `[${cleanUsername}] connected to #${targetRoom}`,
      room: targetRoom,
      timestamp: new Date().toISOString(),
    };

    // Store in history
    if (!roomMessages[targetRoom]) roomMessages[targetRoom] = [];
    roomMessages[targetRoom].push(joinPayload);
    if (roomMessages[targetRoom].length > 100) roomMessages[targetRoom].shift();

    // Broadcast join announcement strictly to target room
    io.to(targetRoom).emit('receive_message', joinPayload);

    // Broadcast updated active roster to everyone in that room
    const roomUsers = getUsersInRoom(targetRoom);
    io.to(targetRoom).emit('room_users_updated', {
      room: targetRoom,
      users: roomUsers,
    });
  });

  // Phase 1, 2, 3: Bidirectional Broadcast of Message Payload
  socket.on('send_message', ({ content, room }) => {
    const user = connectedUsers.get(socket.id);
    const activeRoom = room || (user ? user.currentRoom : 'general');
    const senderName = user ? user.username : 'Anonymous';
    const senderAvatar = user ? user.avatar : '💬';

    if (!content || typeof content !== 'string' || content.trim().length === 0) {
      return;
    }

    const messagePayload = {
      id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      type: 'user',
      socketId: socket.id,
      username: senderName,
      avatar: senderAvatar,
      content: content.trim(),
      room: activeRoom,
      timestamp: new Date().toISOString(),
    };

    console.log(`💬 [BROADCAST] [${activeRoom.toUpperCase()}] [${senderName}]: ${messagePayload.content}`);

    // Save message to room history
    if (!roomMessages[activeRoom]) roomMessages[activeRoom] = [];
    roomMessages[activeRoom].push(messagePayload);
    if (roomMessages[activeRoom].length > 100) roomMessages[activeRoom].shift();

    // STRICT CHANNEL ISOLATION: Broadcast strictly to clients in this activeRoom
    io.to(activeRoom).emit('receive_message', messagePayload);
  });

  // Phase 2: Real-time Keyboard Input / Typing Events
  socket.on('typing_start', ({ room }) => {
    const user = connectedUsers.get(socket.id);
    if (!user) return;
    const activeRoom = room || user.currentRoom;

    // Broadcast typing event strictly to the room (excluding sender)
    socket.to(activeRoom).emit('user_typing', {
      socketId: socket.id,
      username: user.username,
      avatar: user.avatar,
      room: activeRoom,
    });
  });

  socket.on('typing_stop', ({ room }) => {
    const user = connectedUsers.get(socket.id);
    if (!user) return;
    const activeRoom = room || user.currentRoom;

    // Broadcast stop typing strictly to the room
    socket.to(activeRoom).emit('user_stop_typing', {
      socketId: socket.id,
      username: user.username,
      room: activeRoom,
    });
  });

  // Client Disconnect Lifecycle Handler
  socket.on('disconnect', (reason) => {
    const user = connectedUsers.get(socket.id);
    console.log(`❌ [DISCONNECTED] Socket ${socket.id} disconnected. Reason: ${reason}`);

    if (user) {
      const { username, currentRoom } = user;
      connectedUsers.delete(socket.id);

      if (currentRoom) {
        const disconnectPayload = {
          id: `sys-disc-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          type: 'system',
          username: 'System',
          avatar: '🔴',
          content: `[${username}] disconnected.`,
          room: currentRoom,
          timestamp: new Date().toISOString(),
        };

        if (roomMessages[currentRoom]) {
          roomMessages[currentRoom].push(disconnectPayload);
        }

        io.to(currentRoom).emit('receive_message', disconnectPayload);
        io.to(currentRoom).emit('room_users_updated', {
          room: currentRoom,
          users: getUsersInRoom(currentRoom),
        });
        io.to(currentRoom).emit('user_stop_typing', {
          socketId: socket.id,
          username,
          room: currentRoom,
        });
      }
    }
  });
});

// Start the HTTP & WebSocket server
server.listen(PORT, () => {
  console.log(`\n======================================================`);
  console.log(`🚀 [SERVER INITIALIZED] Listening on http://localhost:${PORT}`);
  console.log(`⚡ WebSocket Pipeline ready for client connections`);
  console.log(`📁 Configured Rooms: ${CHANNELS.map((c) => '#' + c.id).join(', ')}`);
  console.log(`======================================================\n`);
});
