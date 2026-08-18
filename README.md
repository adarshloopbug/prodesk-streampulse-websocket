# StreamPulse | Real-Time Bidirectional WebSocket Communication Suite

**Track B: Fullstack Developers — WebSockets & Real-Time Bidirectional Data Pipelines**

StreamPulse is a high-performance, low-latency live communication room platform architected using **Socket.io**, **Node.js/Express**, and a modern **React SPA (Vite)** with glassmorphism aesthetics.

---

## System Architecture

```
                                  +---------------------------------------+
                                  |         React SPA (Client)            |
                                  | - Socket.io-Client                    |
                                  | - Session Identity & Typing Emitters  |
                                  | - Channel Switcher & Room Roster      |
                                  | - Live Packet Pipeline Inspector      |
                                  +-------------------+-------------------+
                                                      |
                                          WebSocket / HTTP Polling
                                          (Bidirectional Pipeline)
                                                      |
                                  +-------------------v-------------------+
                                  |        Node.js / Express Server       |
                                  | - http.createServer + Server(io)      |
                                  | - Handshake & Transport Logger        |
                                  | - Room Segregation (socket.join)      |
                                  | - Isolated Broadcast (io.to().emit)   |
                                  +---------------------------------------+
```

---

## Phase Implementation Breakdown

### Phase 1: WebSocket Initialization & Base MVP (P0)
- **Server Handshake**: Initialized `Socket.io` on top of an Express HTTP server with permissive CORS. Handshake events are logged with socket IDs, IP address, and transport protocols.
- **Client Hydration**: Integrated `socket.io-client` with automatic reconnection, keep-alive, and real-time ping/latency measurement.
- **Bidirectional Broadcast**: Implemented message input. Dispatched payloads are intercepted by the server and broadcast back to the room with timestamps.

### Phase 2: Session Identity & Event Emitters (P1)
- **Session Identity**: Interactive modal prompts user for handle (e.g. `Nakul`) and avatar prior to handshake. All payloads are stamped and rendered as `[Username]: Content` with timestamps and badges.
- **Real-Time Typing Emitters**: Client detects input keystrokes, emits `typing_start`, and debounces `typing_stop` after 1.5s of inactivity. The server broadcasts this state to display `"Nakul is typing..."` with an animated wave indicator to other clients in that room.

### Phase 3: Channel Segregation & Routing Logic (P2)
- **Room Architecture**: Deprecated global broadcasting in favor of room-isolated dispatching (`io.to(room).emit(...)`). Built 4 distinct channels (`#general`, `#tech-support`, `#live-trading`, `#random-dev`).
- **Routing Logic**: Switching rooms calls `socket.leave(previousRoom)` and `socket.join(targetRoom)`. Payloads dispatched in `#tech-support` are strictly isolated from `#general`.
- **Live Room Presence**: Real-time user roster per room updating dynamically on user join, leave, or disconnect.

---

## Running the Application

### 1. Start Backend Server
```bash
cd server
npm install
npm start
# Server listens on http://localhost:5000
```

### 2. Start Frontend React Client
```bash
cd client
npm install
npm run dev
# Client runs on http://localhost:5173
```

---

## Features & UI Highlights
- **Glassmorphic Cyber-Dark Theme**: Sleek dark palette with neon glows, micro-animations, and custom scrollbars.
- **Built-in Pipeline Inspector**: Real-time inspector drawer logs incoming (`▼ IN`) and outgoing (`▲ OUT`) WebSocket packets (`connect`, `join_room`, `send_message`, `typing_start`, etc.) with searchable JSON payloads.
- **Web Audio SFX Engine**: Zero-dependency synthesized audio feedback for message dispatch, receipt, and user presence alerts.
- **Confetti Celebrations**: Visual celebratory animations on room joins and typing `/celebrate`.
