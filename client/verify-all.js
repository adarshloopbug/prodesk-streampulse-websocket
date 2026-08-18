import { io } from 'socket.io-client';

const BACKEND_URL = 'http://localhost:5000';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

let passedTests = 0;
let totalTests = 0;

function assert(condition, message) {
  totalTests++;
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    passedTests++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
  }
}

async function runTestSuite() {
  console.log('\n======================================================');
  console.log('🧪 RUNNING FULL TRACK B VERIFICATION TEST SUITE');
  console.log('======================================================\n');

  // Test 1: Phase 1 - Baseline Connection & Handshake Acknowledgment
  console.log('🔹 [PHASE 1: WebSocket Initialization & Handshake]');
  const socketNakul = io(BACKEND_URL, { transports: ['websocket'] });
  const socketSarah = io(BACKEND_URL, { transports: ['websocket'] });
  const socketAlex = io(BACKEND_URL, { transports: ['websocket'] });

  let nakulHandshake = null;
  let sarahHandshake = null;

  socketNakul.on('connection_acknowledged', (data) => {
    nakulHandshake = data;
  });

  socketSarah.on('connection_acknowledged', (data) => {
    sarahHandshake = data;
  });

  await sleep(600);

  assert(socketNakul.connected, 'Client A (Nakul) connected successfully to WebSocket server');
  assert(socketSarah.connected, 'Client B (Sarah) connected successfully to WebSocket server');
  assert(nakulHandshake !== null, 'Server emitted connection_acknowledged handshake to Client A');
  assert(nakulHandshake?.status === 'connected', 'Handshake status is "connected"');
  assert(Array.isArray(nakulHandshake?.availableRooms), 'Server sent available rooms array in handshake');

  // Test 2: Phase 2 - Session Identity & Room Joining
  console.log('\n🔹 [PHASE 2: Session Identity Setup]');
  socketNakul.emit('join_room', { username: 'Nakul', avatar: '⚡', roomId: 'general' });
  socketSarah.emit('join_room', { username: 'Sarah', avatar: '🦊', roomId: 'general' });
  socketAlex.emit('join_room', { username: 'Alex', avatar: '💻', roomId: 'tech-support' });

  await sleep(600);

  // Test 3: Phase 1 & 2 - Bidirectional Broadcast with Session Identity
  console.log('\n🔹 [PHASE 1 & 2: Bidirectional Message Broadcast with Identity Formatting]');
  const nakulReceivedMessages = [];
  const sarahReceivedMessages = [];
  const alexReceivedMessages = [];

  socketNakul.on('receive_message', (msg) => nakulReceivedMessages.push(msg));
  socketSarah.on('receive_message', (msg) => sarahReceivedMessages.push(msg));
  socketAlex.on('receive_message', (msg) => alexReceivedMessages.push(msg));

  // Nakul sends a message in #general
  socketNakul.emit('send_message', { content: 'Hello world from Nakul!', room: 'general' });
  await sleep(600);

  const nakulMsgInSarah = sarahReceivedMessages.find((m) => m.content === 'Hello world from Nakul!');
  const nakulMsgInNakul = nakulReceivedMessages.find((m) => m.content === 'Hello world from Nakul!');

  assert(nakulMsgInNakul !== undefined, 'Sender (Nakul) received broadcasted message in React DOM pipeline');
  assert(nakulMsgInSarah !== undefined, 'Receiver (Sarah in #general) received broadcasted message');
  assert(nakulMsgInSarah?.username === 'Nakul', 'Message payload carries session identity username "[Nakul]"');
  assert(nakulMsgInSarah?.avatar === '⚡', 'Message payload carries session avatar');
  assert(nakulMsgInSarah?.room === 'general', 'Message payload room is tagged "general"');
  assert(typeof nakulMsgInSarah?.timestamp === 'string', 'Message payload carries ISO server timestamp');

  // Test 4: Phase 2 - Real-Time Keyboard Typing Event Handlers
  console.log('\n🔹 [PHASE 2: Real-Time Keyboard Input Typing Event Handlers]');
  let sarahSawTyping = null;
  let sarahSawStopTyping = null;

  socketSarah.on('user_typing', (data) => {
    sarahSawTyping = data;
  });

  socketSarah.on('user_stop_typing', (data) => {
    sarahSawStopTyping = data;
  });

  // Nakul starts typing in #general
  socketNakul.emit('typing_start', { room: 'general' });
  await sleep(400);

  assert(sarahSawTyping !== null, 'Sarah received "user_typing" event when Nakul typed');
  assert(sarahSawTyping?.username === 'Nakul', 'Typing event correctly identified Nakul as the typing user');
  assert(sarahSawTyping?.room === 'general', 'Typing event isolated to #general room');

  // Nakul stops typing
  socketNakul.emit('typing_stop', { room: 'general' });
  await sleep(400);

  assert(sarahSawStopTyping !== null, 'Sarah received "user_stop_typing" event when Nakul stopped typing');

  // Test 5: Phase 3 - Channel Segregation & Routing Logic
  console.log('\n🔹 [PHASE 3: Channel Segregation & Routing Logic]');
  
  // Clear buffers
  const alexMessagesBefore = alexReceivedMessages.length;

  // Nakul sends message in #general
  socketNakul.emit('send_message', { content: 'Secret general channel chat', room: 'general' });
  await sleep(500);

  const alexSawGeneralMsg = alexReceivedMessages.some((m) => m.content === 'Secret general channel chat');
  assert(!alexSawGeneralMsg, 'CRITICAL: Alex (in #tech-support) DID NOT receive message from #general (Channel Isolation Verified)');

  // Alex sends message in #tech-support
  socketAlex.emit('send_message', { content: 'Alex needs server assistance', room: 'tech-support' });
  await sleep(500);

  const nakulSawTechMsg = nakulReceivedMessages.some((m) => m.content === 'Alex needs server assistance');
  const sarahSawTechMsg = sarahReceivedMessages.some((m) => m.content === 'Alex needs server assistance');
  const alexSawTechMsg = alexReceivedMessages.some((m) => m.content === 'Alex needs server assistance');

  assert(alexSawTechMsg, 'Alex received own message in #tech-support');
  assert(!nakulSawTechMsg, 'CRITICAL: Nakul (in #general) DID NOT receive message from #tech-support');
  assert(!sarahSawTechMsg, 'CRITICAL: Sarah (in #general) DID NOT receive message from #tech-support');

  // Test 6: Phase 3 - Switching Channels
  console.log('\n🔹 [PHASE 3: Channel Switching Dynamic Routing]');
  // Nakul switches from #general to #tech-support
  socketNakul.emit('join_room', { username: 'Nakul', avatar: '⚡', roomId: 'tech-support' });
  await sleep(600);

  // Nakul now sends message in #tech-support
  socketNakul.emit('send_message', { content: 'Nakul joined tech-support to help Alex', room: 'tech-support' });
  await sleep(600);

  const alexSawNakulTechMsg = alexReceivedMessages.some((m) => m.content === 'Nakul joined tech-support to help Alex');
  const sarahSawNakulTechMsg = sarahReceivedMessages.some((m) => m.content === 'Nakul joined tech-support to help Alex');

  assert(alexSawNakulTechMsg, 'Alex in #tech-support received Nakul message after Nakul joined room');
  assert(!sarahSawNakulTechMsg, 'Sarah (still in #general) DID NOT receive #tech-support message');

  // Cleanup
  socketNakul.disconnect();
  socketSarah.disconnect();
  socketAlex.disconnect();

  console.log('\n======================================================');
  console.log(`📊 TEST RESULTS: ${passedTests}/${totalTests} TESTS PASSED`);
  if (passedTests === totalTests) {
    console.log('🎉 ALL REQUIREMENTS (PHASE 1, 2, 3) ARE FULLY FUNCTIONAL!');
  } else {
    console.log('⚠️ Some tests failed. Please review output above.');
  }
  console.log('======================================================\n');

  process.exit(passedTests === totalTests ? 0 : 1);
}

runTestSuite().catch((err) => {
  console.error('Test suite error:', err);
  process.exit(1);
});
