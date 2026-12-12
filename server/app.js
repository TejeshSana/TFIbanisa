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
  hostHandoffMs: 20 * 1000, // offline host hands over to an online human
  emptyRoomTtlMs: 10 * 60 * 1000, // room with no connected humans
  rateLimit: { capacity: 30, refillPerSec: 15 },
  maxRooms: 2000,
  maxSocketsPerIp: 40,
  maxCreatesPerIp: 20, // room creations per IP per window
  createWindowMs: 10 * 60 * 1000,
  soloLobbyTtlMs: 3 * 60 * 1000 // lobby where the creator left and nobody else ever joined
};

const TOKEN_RE = /^[A-Za-z0-9_-]{20,64}$/;
const TAB_RE = /^[A-Za-z0-9_-]{6,64}$/;
const CODE_RE = /^[A-Z0-9]{4,6}$/;

export function createGameServer(options = {}) {
  const cfg = { ...DEFAULTS, ...options };
  const app = express();
  app.disable('x-powered-by');
  const server = http.createServer(app);

  const corsOrigin = process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : '*';
  const io = new Server(server, {
    cors: { origin: corsOrigin },
    // Dead connections are detected in ~30s. Short tab switches survive the
    // heartbeat; anything longer is handled by token resume below, so a
    // dropped socket never costs the player their seat.
    pingInterval: 10000,
    pingTimeout: 20000,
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
  /** ip -> open socket count */
  const ipSockets = new Map();
  /** ip -> timestamps of recent room creations */
  const ipCreates = new Map();

  const trustProxy = process.env.TRUST_PROXY === '1';
  function clientIp(socket) {
    if (trustProxy) {
      // The right-most entry is the one our (single) trusted proxy appended;
      // anything to its left is client-controlled and can be spoofed.
      const fwd = socket.handshake.headers['x-forwarded-for'];
      if (typeof fwd === 'string' && fwd) {
        const hops = fwd.split(',').map((x) => x.trim()).filter(Boolean);
        if (hops.length) return hops[hops.length - 1];
      }
    }
    return socket.handshake.address || 'unknown';
  }

  function allowCreate(ip) {
    const now = Date.now();
    const list = (ipCreates.get(ip) || []).filter((t) => now - t < cfg.createWindowMs);
    if (list.length >= cfg.maxCreatesPerIp) {
      ipCreates.set(ip, list);
      return false;
    }
    list.push(now);
    ipCreates.set(ip, list);
    return true;
  }
  const ipSweep = setInterval(() => {
    const now = Date.now();
    for (const [ip, list] of ipCreates) {
      const fresh = list.filter((t) => now - t < cfg.createWindowMs);
      if (fresh.length) ipCreates.set(ip, fresh);
      else ipCreates.delete(ip);
    }
  }, 60 * 1000);
  ipSweep.unref();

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
    watchHost(room);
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
    ['claim', 'turn'].forEach((k) => clearTimer(code, k));
    const cur = room.status === 'playing' && !room.pendingClaim ? engine.currentPlayer(room) : null;
    const botKey = cur?.isBot ? `${cur.id}:${room.turnDeadline}` : null;
    // Keep a pending bot move if it's still the same bot turn, so state
    // broadcasts (e.g. reconnect churn) can't postpone bots forever.
    if (t.bot && t.botKey !== botKey) clearTimer(code, 'bot');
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

    if (botKey && !t.bot) {
      t.botKey = botKey;
      t.bot = setTimeout(() => {
        t.bot = null;
        t.botKey = null;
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
      const ttl = room.status === 'lobby' && !room.everJoined ? cfg.soloLobbyTtlMs : cfg.emptyRoomTtlMs;
      t.empty = setTimeout(() => destroyRoom(room.code), ttl);
    }
  }

  /**
   * Track when the current host went offline (whatever made them host: room
   * creation, a leave/transfer, or a disconnect) and hand over once they've
   * been gone for hostHandoffMs and someone else is online.
   */
  function watchHost(room) {
    const host = room.players.find((p) => p.id === room.hostId);
    if (!host || host.connected) {
      room.hostOfflineAt = null;
      return;
    }
    if (!room.hostOfflineAt) room.hostOfflineAt = Date.now();
    if (maybeHandoffHost(room)) return;
    const t = timersFor(room.code);
    if (!t.host) {
      const wait = Math.max(0, room.hostOfflineAt + cfg.hostHandoffMs - Date.now()) + 5;
      t.host = setTimeout(() => {
        t.host = null;
        const r = rooms.get(room.code);
        if (r) sync(r); // re-runs watchHost → handoff or reschedule
      }, wait);
    }
  }

  /** If the host has been offline long enough, hand over to an online human. */
  function maybeHandoffHost(room) {
    const host = room.players.find((p) => p.id === room.hostId);
    if (!host || host.connected || !room.hostOfflineAt) return false;
    if (Date.now() - room.hostOfflineAt < cfg.hostHandoffMs) return false;
    const next = room.players.find((p) => !p.isBot && p.connected);
    if (!next) return false;
    room.hostId = next.id;
    room.hostOfflineAt = null;
    engine.addLog(room, `${host.name} is offline — ${next.name} is now the host`);
    return true;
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

  function attachSocket(socket, { token, playerId, code, tabId }) {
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
    const s = sessions.get(token);
    if (s && tabId) s.tabId = tabId;
    clearGrace(playerId);
  }

  function startSession(socket, room, playerId) {
    const token = newToken();
    sessions.set(token, { playerId, code: room.code, tabId: socket.data.tabId || null });
    attachSocket(socket, { token, playerId, code: room.code, tabId: socket.data.tabId });
    return token;
  }

  /**
   * Resume a seat. Returns 'ok' | 'invalid' | 'busy'.
   * 'busy' = another tab owns this seat and is online; an automatic reconnect
   * from a background tab must not steal it. Only an explicit takeover (fresh
   * page load or "Play here instead") may.
   */
  function tryResume(socket, token, { tabId, takeover } = {}) {
    if (typeof token !== 'string' || !TOKEN_RE.test(token)) return 'invalid';
    const s = sessions.get(token);
    if (!s) return 'invalid';
    const room = rooms.get(s.code);
    if (!room || !room.players.some((p) => p.id === s.playerId)) {
      sessions.delete(token);
      return 'invalid';
    }
    const liveSid = liveSocket.get(s.playerId);
    const ownerOnline = liveSid && liveSid !== socket.id && io.sockets.sockets.get(liveSid)?.connected;
    if (ownerOnline && !takeover && s.tabId && s.tabId !== tabId) return 'busy';

    attachSocket(socket, { token, playerId: s.playerId, code: s.code, tabId });
    engine.setPlayerConnected(room, s.playerId, true);
    if (room.hostId === s.playerId) room.hostOfflineAt = null;
    else maybeHandoffHost(room);
    checkRoomEmpty(room);
    socket.emit('session:resumed', { code: room.code, playerId: s.playerId });
    sync(room);
    return 'ok';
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
    if (b.tokens < 1) {
      socket.data.rejected = (socket.data.rejected || 0) + 1;
      // A client that keeps hammering after being told to slow down is cut off.
      if (socket.data.rejected > 60) socket.disconnect(true);
      return false;
    }
    socket.data.rejected = 0;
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
      if (!allow(socket)) {
        if (socket.data.rejected <= 3) reply({ error: 'Slow down a little!' });
        return undefined;
      }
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

  io.use((socket, next) => {
    const ip = clientIp(socket);
    const n = ipSockets.get(ip) || 0;
    if (n >= cfg.maxSocketsPerIp) return next(new Error('Too many connections from your network'));
    ipSockets.set(ip, n + 1);
    socket.data.ip = ip;
    socket.once('disconnect', () => {
      const left = (ipSockets.get(ip) || 1) - 1;
      if (left <= 0) ipSockets.delete(ip);
      else ipSockets.set(ip, left);
    });
    next();
  });

  io.on('connection', (socket) => {
    const auth = socket.handshake.auth || {};
    socket.data.tabId = typeof auth.tabId === 'string' && TAB_RE.test(auth.tabId) ? auth.tabId : null;
    if (auth.token) {
      const r = tryResume(socket, auth.token, { tabId: socket.data.tabId, takeover: auth.takeover === true });
      if (r === 'invalid') socket.emit('session:invalid');
      else if (r === 'busy') socket.emit('session:replaced');
    }

    on(
      socket,
      'session:resume',
      ({ token, takeover }, reply) => {
        if (socket.data.playerId) return reply({ ok: true, code: socket.data.code, playerId: socket.data.playerId });
        const r = tryResume(socket, token, { tabId: socket.data.tabId, takeover: takeover === true });
        if (r === 'ok') return reply({ ok: true, code: socket.data.code, playerId: socket.data.playerId });
        if (r === 'busy') return reply({ error: 'Open in another tab', code: 'BUSY' });
        return reply({ error: 'Session expired', code: 'NO_SESSION' });
      },
      { needsRoom: false }
    );

    // Leave a seat by token (used when "Leave" was pressed while offline).
    on(
      socket,
      'session:leave',
      ({ token }, reply) => {
        const s = typeof token === 'string' && TOKEN_RE.test(token) ? sessions.get(token) : null;
        const room = s && rooms.get(s.code);
        if (room && room.players.some((p) => p.id === s.playerId)) {
          if (socket.data.playerId === s.playerId) {
            socket.leave(room.code);
            socket.data.playerId = null;
            socket.data.code = null;
          }
          removePlayer(room, s.playerId, 'left the table');
        }
        reply({ ok: true });
      },
      { needsRoom: false }
    );

    on(
      socket,
      'room:create',
      ({ name, settings, bots }, reply) => {
        if (rooms.size >= cfg.maxRooms) return reply({ error: 'Server is busy, try again shortly' });
        if (name != null && typeof name !== 'string') return reply({ error: 'Invalid name' });
        if (!allowCreate(socket.data.ip)) return reply({ error: 'Too many tables opened from your network. Try again later.' });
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
        room.everJoined = true;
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
    on(socket, 'game:voteClaim', (room, player, { decision, claimId }, reply) =>
      result(room, engine.voteClaimAction(room, player.id, decision, claimId), reply)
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
    clearInterval(ipSweep);
    io.close();
    return new Promise((resolve) => server.close(() => resolve()));
  }

  return { app, server, io, rooms, sessions, close, config: cfg };
}
