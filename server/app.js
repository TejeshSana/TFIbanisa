/**
 * HTTP + Socket.IO layer.
 *
 * Identity model (fixes "players log out when switching tabs"):
 *   - On create/join the server issues a secret session token + a public
 *     playerId. The client keeps the token in localStorage and sends it in the
 *     socket handshake (`auth.token`) on every (re)connect.
 *   - A dropped socket only marks the player "offline". Their seat, hand and
 *     score are kept for a grace period. Reconnecting with the token re-attaches
 *     the new socket to the same seat.
 *   - Only an explicit "Leave" or an expired grace period removes a player.
 */
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { randomBytes } from 'crypto';
import { fileURLToPath } from 'url';
import { Server } from 'socket.io';
import * as engine from './gameEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.resolve(__dirname, '../dist');

const DEFAULTS = {
  lobbyGraceMs: 2 * 60 * 1000, // offline player kept in lobby
  gameGraceMs: 5 * 60 * 1000, // offline player kept during a round
  botDelayMs: 1300,
  emptyRoomTtlMs: 10 * 60 * 1000, // room with no connected humans
  rateLimit: { capacity: 30, refillPerSec: 15 },
  maxRooms: 2000
};

const TOKEN_RE = /^[A-Za-z0-9_-]{20,64}$/;
const CODE_RE = /^[A-Z0-9]{4,6}$/;

export function createGameServer(options = {}) {
  const cfg = { ...DEFAULTS, ...options };
  const app = express();
  app.disable('x-powered-by');
  const server = http.createServer(app);

  const corsOrigin = process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : '*';
  const io = new Server(server, {
    cors: { origin: corsOrigin },
    // Background tabs (esp. mobile) throttle JS. A generous pingTimeout keeps
    // the socket alive across short tab switches; anything longer is handled by
    // token resume below.
    pingInterval: 20000,
    pingTimeout: 45000,
    maxHttpBufferSize: 16 * 1024
  });

  /** code -> room */
  const rooms = new Map();
  /** token -> { playerId, code } */
  const sessions = new Map();
  /** playerId -> socketId (the one live socket for that player) */
  const liveSocket = new Map();
  /** code -> { bot, claim, turn, empty } timers */
  const roomTimers = new Map();
  /** playerId -> removal timer */
  const graceTimers = new Map();

  const newToken = () => randomBytes(24).toString('base64url');
  const newPlayerId = () => `p_${randomBytes(8).toString('hex')}`;

  // ------------------------------------------------------------ broadcasting

  function emitState(room) {
    const now = Date.now();
    room.version = (room.version || 0) + 1;
    for (const p of room.players) {
      if (p.isBot) continue;
      const sid = liveSocket.get(p.id);
      if (!sid) continue;
      io.to(sid).emit('room:state', { ...engine.sanitizeRoomForPlayer(room, p.id, now), version: room.version });
    }
  }

  function sync(room) {
    if (!rooms.has(room.code)) return;
    emitState(room);
    scheduleRoomTimers(room);
  }

  // ------------------------------------------------------------ timers

  function timersFor(code) {
    if (!roomTimers.has(code)) roomTimers.set(code, {});
    return roomTimers.get(code);
  }

  function clearTimer(code, key) {
    const t = roomTimers.get(code);
    if (t?.[key]) {
      clearTimeout(t[key]);
      t[key] = null;
    }
  }

  function scheduleRoomTimers(room) {
    const code = room.code;
    const t = timersFor(code);
    ['bot', 'claim', 'turn'].forEach((k) => clearTimer(code, k));
    if (room.status !== 'playing') return;

    if (room.pendingClaim && room.claimDeadline) {
      const createdAt = room.pendingClaim.createdAt;
      t.claim = setTimeout(() => {
        const r = rooms.get(code);
        if (!r?.pendingClaim || r.pendingClaim.createdAt !== createdAt) return;
        engine.claimTimeout(r);
        sync(r);
      }, Math.max(0, room.claimDeadline - Date.now()));
      return;
    }

    const cur = engine.currentPlayer(room);
    if (cur?.isBot) {
      t.bot = setTimeout(() => {
        const r = rooms.get(code);
        if (!r) return;
        engine.runBotTurn(r);
        sync(r);
      }, cfg.botDelayMs);
    }

    if (room.turnDeadline) {
      const deadline = room.turnDeadline;
      t.turn = setTimeout(() => {
        const r = rooms.get(code);
        if (!r || r.turnDeadline !== deadline || r.pendingClaim) return;
        engine.skipTurnTimeout(r);
        sync(r);
      }, Math.max(0, deadline - Date.now()));
    }
  }

  function destroyRoom(code) {
    const room = rooms.get(code);
    const t = roomTimers.get(code);
    if (t) Object.values(t).forEach((x) => x && clearTimeout(x));
    roomTimers.delete(code);
    if (room) {
      for (const p of room.players) {
        clearGrace(p.id);
        liveSocket.delete(p.id);
      }
    }
    for (const [token, s] of sessions) if (s.code === code) sessions.delete(token);
    rooms.delete(code);
  }

  /** Delete rooms that have had no connected human for a while. */
  function checkRoomEmpty(room) {
    const t = timersFor(room.code);
    const anyOnline = room.players.some((p) => !p.isBot && p.connected);
    const anyHuman = room.players.some((p) => !p.isBot);
    if (!anyHuman) return destroyRoom(room.code);
    if (anyOnline) {
      clearTimer(room.code, 'empty');
      return;
    }
    if (!t.empty) {
      t.empty = setTimeout(() => destroyRoom(room.code), cfg.emptyRoomTtlMs);
    }
  }

  function clearGrace(playerId) {
    const t = graceTimers.get(playerId);
    if (t) clearTimeout(t);
    graceTimers.delete(playerId);
  }

  function removePlayer(room, playerId, reason) {
    clearGrace(playerId);
    liveSocket.delete(playerId);
    for (const [token, s] of sessions) if (s.playerId === playerId) sessions.delete(token);
    engine.removePlayerFromRoom(room, playerId, reason);
    if (!room.players.some((p) => !p.isBot)) return destroyRoom(room.code);
    checkRoomEmpty(room);
    sync(room);
  }

  // ------------------------------------------------------------ session helpers

  function attachSocket(socket, { token, playerId, code }) {
    const prev = liveSocket.get(playerId);
    if (prev && prev !== socket.id) {
      const old = io.sockets.sockets.get(prev);
      if (old) {
        old.data.playerId = null;
        old.data.code = null;
        old.emit('session:replaced');
        old.leave(code);
      }
    }
    liveSocket.set(playerId, socket.id);
    socket.data.playerId = playerId;
    socket.data.code = code;
    socket.data.token = token;
    socket.join(code);
    clearGrace(playerId);
  }

  function startSession(socket, room, playerId) {
    const token = newToken();
    sessions.set(token, { playerId, code: room.code });
    attachSocket(socket, { token, playerId, code: room.code });
    return token;
  }

  function tryResume(socket, token) {
    if (typeof token !== 'string' || !TOKEN_RE.test(token)) return false;
    const s = sessions.get(token);
    if (!s) return false;
    const room = rooms.get(s.code);
    if (!room || !room.players.some((p) => p.id === s.playerId)) {
      sessions.delete(token);
      return false;
    }
    attachSocket(socket, { token, playerId: s.playerId, code: s.code });
    engine.setPlayerConnected(room, s.playerId, true);
    checkRoomEmpty(room);
    socket.emit('session:resumed', { code: room.code, playerId: s.playerId });
    sync(room);
    return true;
  }

  /** If this socket is already seated somewhere, leave that seat first. */
  function leaveCurrentSeat(socket) {
    const { playerId, code } = socket.data;
    if (!playerId || !code) return;
    const room = rooms.get(code);
    socket.leave(code);
    socket.data.playerId = null;
    socket.data.code = null;
    if (room) removePlayer(room, playerId, 'left the table');
  }

  // ------------------------------------------------------------ rate limiting

  function allow(socket) {
    const now = Date.now();
    const b = socket.data.bucket || { tokens: cfg.rateLimit.capacity, at: now };
    b.tokens = Math.min(cfg.rateLimit.capacity, b.tokens + ((now - b.at) / 1000) * cfg.rateLimit.refillPerSec);
    b.at = now;
    socket.data.bucket = b;
    if (b.tokens < 1) return false;
    b.tokens -= 1;
    return true;
  }

  /**
   * Wrap a handler: rate limit, safe callback, exception guard, room lookup.
   * needsRoom: handler receives (room, player, payload, reply)
   */
  function on(socket, event, handler, { needsRoom = true, hostOnly = false } = {}) {
    socket.on(event, (payload, cb) => {
      const reply = typeof cb === 'function' ? cb : typeof payload === 'function' ? payload : () => {};
      const data = payload && typeof payload === 'object' ? payload : {};
      if (!allow(socket)) return reply({ error: 'Slow down a little!' });
      try {
        if (!needsRoom) return handler(data, reply);
        const room = rooms.get(socket.data.code);
        const player = room?.players.find((p) => p.id === socket.data.playerId);
        if (!room || !player) return reply({ error: 'You are not at a table', code: 'NO_ROOM' });
        if (hostOnly && room.hostId !== player.id) return reply({ error: 'Only the host can do that' });
        return handler(room, player, data, reply);
      } catch (err) {
        console.error(`[socket] ${event} failed`, err);
        reply({ error: 'Something went wrong. Please try again.' });
      }
    });
  }

  function result(room, res, reply) {
    if (res?.error) return reply(res);
    sync(room);
    return reply({ ok: true, ...res });
  }

  // ------------------------------------------------------------ connection

  io.on('connection', (socket) => {
    const resumed = tryResume(socket, socket.handshake.auth?.token);
    if (!resumed && socket.handshake.auth?.token) socket.emit('session:invalid');

    on(
      socket,
      'session:resume',
      ({ token }, reply) => {
        if (socket.data.playerId) return reply({ ok: true, code: socket.data.code, playerId: socket.data.playerId });
        if (tryResume(socket, token)) return reply({ ok: true, code: socket.data.code, playerId: socket.data.playerId });
        return reply({ error: 'Session expired', code: 'NO_SESSION' });
      },
      { needsRoom: false }
    );

    on(
      socket,
      'room:create',
      ({ name, settings, bots }, reply) => {
        if (rooms.size >= cfg.maxRooms) return reply({ error: 'Server is busy, try again shortly' });
        leaveCurrentSeat(socket);
        let code = engine.generateRoomCode();
        while (rooms.has(code)) code = engine.generateRoomCode();
        const playerId = newPlayerId();
        const room = engine.createRoom(code, { id: playerId, name }, settings);
        rooms.set(code, room);
        const botCount = Math.max(0, Math.min(5, Number(bots) || 0));
        for (let i = 0; i < botCount; i++) engine.addBotToRoom(room);
        const token = startSession(socket, room, playerId);
        sync(room);
        reply({ ok: true, code, token, playerId });
      },
      { needsRoom: false }
    );

    on(
      socket,
      'room:join',
      ({ code, name }, reply) => {
        const clean = String(code || '').trim().toUpperCase();
        if (!CODE_RE.test(clean)) return reply({ error: 'Enter a valid room code' });
        const room = rooms.get(clean);
        if (!room) return reply({ error: 'Room not found. Check the code!' });
        if (socket.data.code === clean && socket.data.playerId) {
          return reply({ ok: true, code: clean, token: socket.data.token, playerId: socket.data.playerId });
        }
        const playerId = newPlayerId();
        const res = engine.addHumanPlayer(room, { id: playerId, name });
        if (res.error) return reply(res);
        leaveCurrentSeat(socket);
        const token = startSession(socket, room, playerId);
        checkRoomEmpty(room);
        sync(room);
        reply({ ok: true, code: clean, token, playerId });
      },
      { needsRoom: false }
    );

    on(socket, 'room:leave', (room, player, _d, reply) => {
      socket.leave(room.code);
      socket.data.playerId = null;
      socket.data.code = null;
      removePlayer(room, player.id, 'left the table');
      reply({ ok: true });
    });

    on(
      socket,
      'room:addBot',
      (room, _p, _d, reply) => result(room, engine.addBotToRoom(room), reply),
      { hostOnly: true }
    );

    on(
      socket,
      'room:removePlayer',
      (room, player, { targetId }, reply) => {
        if (room.status === 'playing') return reply({ error: 'Remove players between rounds' });
        if (targetId === player.id) return reply({ error: 'Use Leave to exit' });
        const target = room.players.find((p) => p.id === targetId);
        if (!target) return reply({ error: 'Player not found' });
        const sid = liveSocket.get(targetId);
        if (sid) {
          const s = io.sockets.sockets.get(sid);
          s?.emit('session:kicked');
          s?.leave(room.code);
          if (s) {
            s.data.playerId = null;
            s.data.code = null;
          }
        }
        removePlayer(room, targetId, target.isBot ? 'was removed' : 'was removed by the host');
        reply({ ok: true });
      },
      { hostOnly: true }
    );

    on(
      socket,
      'room:updateSettings',
      (room, _p, settings, reply) => result(room, engine.updateSettings(room, settings), reply),
      { hostOnly: true }
    );

    on(socket, 'game:start', (room, _p, _d, reply) => result(room, engine.startGame(room), reply), { hostOnly: true });
    on(socket, 'game:nextRound', (room, _p, _d, reply) => result(room, engine.nextRound(room), reply), {
      hostOnly: true
    });
    on(socket, 'game:toLobby', (room, _p, _d, reply) => result(room, engine.returnToLobby(room), reply), {
      hostOnly: true
    });

    on(socket, 'game:playCard', (room, player, { cardId, movieName }, reply) =>
      result(room, engine.playCardAction(room, player.id, String(cardId || ''), movieName), reply)
    );
    on(socket, 'game:drawCard', (room, player, _d, reply) => {
      const res = engine.drawCardAction(room, player.id);
      if (res.error) return reply(res);
      sync(room);
      reply({ ok: true });
    });
    on(socket, 'game:voteClaim', (room, player, { decision }, reply) =>
      result(room, engine.voteClaimAction(room, player.id, decision), reply)
    );

    on(socket, 'room:sync', (room, player, _d, reply) => {
      socket.emit('room:state', { ...engine.sanitizeRoomForPlayer(room, player.id), version: room.version });
      reply({ ok: true });
    });

    socket.on('disconnect', () => {
      const { playerId, code } = socket.data;
      if (!playerId || !code) return;
      if (liveSocket.get(playerId) !== socket.id) return; // a newer tab took over
      liveSocket.delete(playerId);
      const room = rooms.get(code);
      if (!room) return;
      engine.setPlayerConnected(room, playerId, false);
      // A voter going offline must not block a pending claim.
      if (room.pendingClaim) engine.resolveClaimIfReady(room);

      const grace = room.status === 'lobby' ? cfg.lobbyGraceMs : cfg.gameGraceMs;
      clearGrace(playerId);
      graceTimers.set(
        playerId,
        setTimeout(() => {
          graceTimers.delete(playerId);
          const r = rooms.get(code);
          const p = r?.players.find((x) => x.id === playerId);
          if (r && p && !p.connected) removePlayer(r, playerId, 'timed out and left the table');
        }, grace)
      );
      checkRoomEmpty(room);
      sync(room);
    });
  });

  // ------------------------------------------------------------ http

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    next();
  });

  app.get('/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size, sockets: io.engine.clientsCount, uptime: Math.round(process.uptime()) });
  });

  if (fs.existsSync(DIST)) {
    app.use(
      '/assets',
      express.static(path.join(DIST, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false })
    );
    app.use('/images', express.static(path.join(DIST, 'images'), { maxAge: '7d' }));
    app.use(express.static(DIST, { maxAge: 0 }));
    app.get('*', (_req, res) => res.sendFile(path.join(DIST, 'index.html')));
  } else {
    app.get('/', (_req, res) => res.json({ status: 'TFI Banisa Online backend running' }));
  }

  function close() {
    for (const code of [...rooms.keys()]) destroyRoom(code);
    for (const t of graceTimers.values()) clearTimeout(t);
    graceTimers.clear();
    io.close();
    return new Promise((resolve) => server.close(() => resolve()));
  }

  return { app, server, io, rooms, sessions, close, config: cfg };
}
