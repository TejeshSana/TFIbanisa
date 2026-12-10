import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { Server } from 'socket.io';
import {
  createRoom,
  generateRoomCode,
  addBotToRoom,
  removePlayerFromRoom,
  startGame,
  playCardAction,
  drawCardAction,
  voteClaimAction,
  finalizeClaimAccept,
  runBotTurn,
  skipTurnTimeout,
  sanitizeRoomForPlayer,
  addLog
} from './gameEngine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distPath = path.resolve(__dirname, '../dist');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

const rooms = new Map();
const socketToRoom = new Map();
const botTimers = new Map();
const claimTimers = new Map();
const turnTimers = new Map();

function broadcastRoom(room) {
  for (const player of room.players) {
    if (!player.isBot) {
      io.to(player.id).emit('room:state', sanitizeRoomForPlayer(room, player.id));
    }
  }
  scheduleBotIfNeeded(room);
  scheduleClaimTimeoutIfNeeded(room);
  scheduleTurnTimeoutIfNeeded(room);
}

function scheduleBotIfNeeded(room) {
  if (botTimers.has(room.code)) {
    clearTimeout(botTimers.get(room.code));
    botTimers.delete(room.code);
  }
  if (room.status !== 'playing' || room.pendingClaim) return;
  const current = room.players[room.currentTurnIndex];
  if (!current || !current.isBot) return;

  const timer = setTimeout(() => {
    botTimers.delete(room.code);
    const activeRoom = rooms.get(room.code);
    if (!activeRoom) return;
    runBotTurn(activeRoom);
    broadcastRoom(activeRoom);
  }, 1300);

  botTimers.set(room.code, timer);
}

function scheduleClaimTimeoutIfNeeded(room) {
  if (claimTimers.has(room.code)) {
    clearTimeout(claimTimers.get(room.code));
    claimTimers.delete(room.code);
  }
  if (room.status !== 'playing' || !room.pendingClaim) return;

  const claimCreatedAt = room.pendingClaim.createdAt;
  const timer = setTimeout(() => {
    claimTimers.delete(room.code);
    const activeRoom = rooms.get(room.code);
    if (!activeRoom || !activeRoom.pendingClaim) return;
    if (activeRoom.pendingClaim.createdAt !== claimCreatedAt) return;
    addLog(activeRoom, 'No challenge in time — claim auto-accepted!');
    finalizeClaimAccept(activeRoom, activeRoom.pendingClaim);
    broadcastRoom(activeRoom);
  }, 15000);

  claimTimers.set(room.code, timer);
}

function scheduleTurnTimeoutIfNeeded(room) {
  if (turnTimers.has(room.code)) {
    clearTimeout(turnTimers.get(room.code));
    turnTimers.delete(room.code);
  }
  if (room.status !== 'playing' || room.pendingClaim || !room.turnDeadline) return;

  const deadline = room.turnDeadline;
  const delay = Math.max(0, deadline - Date.now());
  const timer = setTimeout(() => {
    turnTimers.delete(room.code);
    const activeRoom = rooms.get(room.code);
    if (!activeRoom || activeRoom.status !== 'playing' || activeRoom.pendingClaim) return;
    if (activeRoom.turnDeadline !== deadline) return;
    skipTurnTimeout(activeRoom);
    broadcastRoom(activeRoom);
  }, delay);

  turnTimers.set(room.code, timer);
}

io.on('connection', (socket) => {
  socket.on('room:create', ({ name }, cb) => {
    let code = generateRoomCode();
    while (rooms.has(code)) code = generateRoomCode();
    const room = createRoom(code, socket.id, name || 'Player 1');
    rooms.set(code, room);
    socketToRoom.set(socket.id, code);
    socket.join(code);
    broadcastRoom(room);
    cb?.({ ok: true, code });
  });

  socket.on('room:join', ({ code, name }, cb) => {
    const cleanCode = String(code || '').trim().toUpperCase();
    const room = rooms.get(cleanCode);
    if (!room) return cb?.({ error: 'Room not found. Check the code!' });
    if (room.status !== 'lobby') return cb?.({ error: 'Game already in progress!' });
    if (room.players.length >= room.settings.maxPlayers) {
      return cb?.({ error: 'Room is full (max 8 players)' });
    }

    const cleanName = String(name || 'Player').trim().slice(0, 20) || 'Player';
    room.players.push({
      id: socket.id,
      name: cleanName,
      isBot: false,
      avatarColor: ['#f5c542', '#f472b6', '#38d9a9', '#60a5fa', '#fb923c', '#c084fc', '#f87171', '#a3e635'][
        room.players.length % 8
      ],
      hand: [],
      connected: true,
      score: 0
    });
    socketToRoom.set(socket.id, cleanCode);
    socket.join(cleanCode);
    addLog(room, `${cleanName} joined the table`);
    broadcastRoom(room);
    cb?.({ ok: true, code: cleanCode });
  });

  socket.on('room:addBot', (_, cb) => {
    const code = socketToRoom.get(socket.id);
    const room = rooms.get(code);
    if (!room) return cb?.({ error: 'Not in a room' });
    if (room.hostId !== socket.id) return cb?.({ error: 'Only host can add bots' });
    const res = addBotToRoom(room);
    if (res.error) return cb?.(res);
    broadcastRoom(room);
    cb?.({ ok: true });
  });

  socket.on('room:removePlayer', ({ targetId }, cb) => {
    const code = socketToRoom.get(socket.id);
    const room = rooms.get(code);
    if (!room || room.hostId !== socket.id) return;
    if (targetId === socket.id) return;
    removePlayerFromRoom(room, targetId);
    socketToRoom.delete(targetId);
    broadcastRoom(room);
    cb?.({ ok: true });
  });

  socket.on('room:updateSettings', (settings, cb) => {
    const code = socketToRoom.get(socket.id);
    const room = rooms.get(code);
    if (!room || room.hostId !== socket.id) return;
    if (settings.handSize && [4, 6, 8].includes(Number(settings.handSize))) {
      room.settings.handSize = Number(settings.handSize);
    }
    if (settings.verificationMode && ['classic', 'verified'].includes(settings.verificationMode)) {
      room.settings.verificationMode = settings.verificationMode;
    }
    broadcastRoom(room);
    cb?.({ ok: true });
  });

  socket.on('game:start', (_, cb) => {
    const code = socketToRoom.get(socket.id);
    const room = rooms.get(code);
    if (!room) return cb?.({ error: 'Room not found' });
    if (room.hostId !== socket.id) return cb?.({ error: 'Only host can start' });
    const res = startGame(room);
    if (res.error) return cb?.(res);
    broadcastRoom(room);
    cb?.({ ok: true });
  });

  socket.on('game:nextRound', (_, cb) => {
    const code = socketToRoom.get(socket.id);
    const room = rooms.get(code);
    if (!room || room.hostId !== socket.id) return;
    room.round += 1;
    const res = startGame(room);
    if (res.error) return cb?.(res);
    broadcastRoom(room);
    cb?.({ ok: true });
  });

  socket.on('game:playCard', ({ cardId, movieName }, cb) => {
    const code = socketToRoom.get(socket.id);
    const room = rooms.get(code);
    if (!room) return cb?.({ error: 'Room not found' });
    const res = playCardAction(room, socket.id, cardId, movieName);
    if (res.error) return cb?.(res);
    broadcastRoom(room);
    cb?.({ ok: true });
  });

  socket.on('game:drawCard', (_, cb) => {
    const code = socketToRoom.get(socket.id);
    const room = rooms.get(code);
    if (!room) return cb?.({ error: 'Room not found' });
    const res = drawCardAction(room, socket.id);
    if (res.error) return cb?.(res);
    broadcastRoom(room);
    cb?.({ ok: true });
  });

  socket.on('game:voteClaim', ({ decision }, cb) => {
    const code = socketToRoom.get(socket.id);
    const room = rooms.get(code);
    if (!room) return cb?.({ error: 'Room not found' });
    const res = voteClaimAction(room, socket.id, decision);
    if (res.error) return cb?.(res);
    broadcastRoom(room);
    cb?.({ ok: true });
  });

  socket.on('disconnect', () => {
    const code = socketToRoom.get(socket.id);
    socketToRoom.delete(socket.id);
    if (!code) return;
    const room = rooms.get(code);
    if (!room) return;
    removePlayerFromRoom(room, socket.id);
    const humanCount = room.players.filter((p) => !p.isBot).length;
    if (humanCount === 0) {
      rooms.delete(code);
      if (botTimers.has(code)) clearTimeout(botTimers.get(code));
      if (claimTimers.has(code)) clearTimeout(claimTimers.get(code));
      if (turnTimers.has(code)) clearTimeout(turnTimers.get(code));
    } else {
      broadcastRoom(room);
    }
  });
});

app.get('/health', (req, res) => {
  res.json({ ok: true });
});

if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res.json({ status: 'TFI Banisa Online backend running' });
  });
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`TFI Banisa Online server listening on http://localhost:${PORT}`);
});
