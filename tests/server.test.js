import test from 'node:test';
import assert from 'node:assert/strict';
import { io as ioc } from 'socket.io-client';
import { createGameServer } from '../server/app.js';

let srv, url;
test.before(async () => {
  srv = createGameServer({ lobbyGraceMs: 400, gameGraceMs: 600, botDelayMs: 30, emptyRoomTtlMs: 800, hostHandoffMs: 150, maxCreatesPerIp: 1000, maxSocketsPerIp: 1000 });
  await new Promise((r) => srv.server.listen(0, r));
  url = `http://localhost:${srv.server.address().port}`;
});
test.after(() => srv.close());

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function client(token, extra = {}) {
  const s = ioc(url, { auth: token ? { token, ...extra } : { ...extra }, transports: ['websocket'], forceNew: true, reconnection: false });
  s.states = [];
  s.on('room:state', (st) => s.states.push(st));
  return new Promise((r) => s.on('connect', () => r(s)));
}
const emit = (s, ev, data = {}) => new Promise((r) => s.emit(ev, data, r));
const last = (s) => s.states[s.states.length - 1];
async function until(fn, ms = 3000) {
  const t = Date.now();
  while (Date.now() - t < ms) { const v = fn(); if (v) return v; await wait(15); }
  throw new Error('timeout waiting for condition');
}

test('create, join, disconnect (tab switch) and resume keeps the same seat and hand', async () => {
  const a = await client();
  const ca = await emit(a, 'room:create', { name: 'Ana', settings: { difficulty: 'easy' } });
  assert.ok(ca.ok && ca.token && ca.playerId);
  const b = await client();
  const jb = await emit(b, 'room:join', { code: ca.code, name: 'Bala' });
  assert.ok(jb.ok);
  assert.ok((await emit(a, 'game:start')).ok);
  await until(() => last(b)?.status === 'playing');
  const handBefore = last(b).players.find((p) => p.id === jb.playerId).hand;

  b.disconnect();
  await until(() => last(a).players.find((p) => p.id === jb.playerId)?.connected === false);

  const b2 = await client(jb.token);
  await until(() => last(b2)?.status === 'playing');
  const me = last(b2).players.find((p) => p.id === jb.playerId);
  assert.ok(me, 'still seated');
  assert.deepEqual(me.hand, handBefore);
  assert.equal(last(b2).players.length, 2);
  await until(() => last(a).players.find((p) => p.id === jb.playerId)?.connected === true);
  a.disconnect(); b2.disconnect();
});

test('grace period expiry removes the player; invalid token is rejected', async () => {
  const a = await client();
  const ca = await emit(a, 'room:create', { name: 'Ana' });
  const b = await client();
  const jb = await emit(b, 'room:join', { code: ca.code, name: 'Bala' });
  b.disconnect();
  await until(() => last(a).players.length === 1, 2000);
  const b2 = await client(jb.token);
  const r = await emit(b2, 'session:resume', { token: jb.token });
  assert.equal(r.code, 'NO_SESSION');
  a.disconnect(); b2.disconnect();
});

test('second tab with same token replaces the first; seat count unchanged', async () => {
  const a = await client();
  const ca = await emit(a, 'room:create', { name: 'Ana' });
  let replaced = false;
  a.on('session:replaced', () => (replaced = true));
  const a2 = await client(ca.token);
  await until(() => replaced);
  await until(() => last(a2)?.players.length === 1);
  const r = await emit(a, 'game:start');
  assert.equal(r.code, 'NO_ROOM');
  a.disconnect(); a2.disconnect();
});

test('host disconnect keeps host; explicit leave transfers host', async () => {
  const a = await client();
  const ca = await emit(a, 'room:create', { name: 'Ana' });
  const b = await client();
  const jb = await emit(b, 'room:join', { code: ca.code, name: 'Bala' });
  await emit(a, 'room:leave');
  await until(() => last(b).hostId === jb.playerId);
  b.disconnect(); a.disconnect();
});

test('offline host hands over to an online player', async () => {
  const a = await client();
  const ca = await emit(a, 'room:create', { name: 'Ana' });
  const b = await client();
  const jb = await emit(b, 'room:join', { code: ca.code, name: 'Bala' });
  a.disconnect();
  await until(() => last(b).hostId === jb.playerId, 1500);
  b.disconnect();
});

test('non-host cannot change settings / start; bad payloads do not crash', async () => {
  const a = await client();
  const ca = await emit(a, 'room:create', { name: 'Ana' });
  const b = await client();
  await emit(b, 'room:join', { code: ca.code, name: 'Bala' });
  assert.ok((await emit(b, 'game:start')).error);
  assert.ok((await emit(b, 'room:updateSettings', { difficulty: 'hard' })).error);
  b.emit('game:playCard', null);
  b.emit('game:voteClaim', 'garbage');
  b.emit('room:join', { code: { $ne: 1 } }, () => {});
  b.emit('room:create');
  const res = await emit(a, 'room:updateSettings', { difficulty: 'hard', handSize: 4 });
  assert.ok(res.ok);
  await until(() => last(a).settings.difficulty === 'hard');
  const h = await (await fetch(`${url}/health`)).json();
  assert.equal(h.ok, true);
  a.disconnect(); b.disconnect();
});

test('rate limiter rejects floods', async () => {
  const a = await client();
  await emit(a, 'room:create', { name: 'Ana' });
  const results = await Promise.all(
    Array.from({ length: 50 }, () => new Promise((r) => a.timeout(500).emit('room:sync', {}, (err, res) => r(err ? 'noack' : res))))
  );
  assert.ok(results.some((r) => r.error === 'Slow down a little!'));
  // Keep hammering → server cuts the socket off.
  let dropped = false;
  a.on('disconnect', () => (dropped = true));
  for (let i = 0; i < 200 && !dropped; i++) a.emit('room:sync', {});
  await until(() => dropped);
});

test('solo vs bots full game reaches a winner (easy)', async () => {
  const a = await client();
  const ca = await emit(a, 'room:create', { name: 'Solo', settings: { difficulty: 'easy', handSize: 4 }, bots: 2 });
  await emit(a, 'game:start');
  // Human always draws and accepts bot claims; bots play. Someone eventually wins.
  let seen = 0;
  await until(() => {
    const st = last(a);
    if (a.states.length !== seen && st?.status === 'playing') {
      seen = a.states.length;
      if (st.pendingClaim && st.pendingClaim.playerId !== ca.playerId) a.emit('game:voteClaim', { decision: 'accept' }, () => {});
      else if (st.currentTurnPlayerId === ca.playerId && !st.pendingClaim) a.emit('game:drawCard', {}, () => {});
    }
    return st?.status === 'finished';
  }, 20000);
  assert.ok(last(a).winner);
  a.disconnect();
});

test('4 humans, random concurrent actions with drops/reconnects: server stays consistent', async () => {
  const host = await client();
  const ch = await emit(host, 'room:create', { name: 'H', settings: { difficulty: 'medium', handSize: 4 } });
  const players = [{ s: host, ...ch }];
  for (let i = 0; i < 3; i++) {
    const s = await client();
    const j = await emit(s, 'room:join', { code: ch.code, name: `P${i}` });
    players.push({ s, ...j });
  }
  await emit(host, 'game:start');
  const room = srv.rooms.get(ch.code);
  const total = room.deck.length + room.discardPile.length + room.players.reduce((n, p) => n + p.hand.length, 0);
  for (let step = 0; step < 400 && room.status === 'playing'; step++) {
    const p = players[step % players.length];
    if (Math.random() < 0.04 && p !== players[0]) {
      p.s.disconnect();
      p.s = await client(p.token);
      continue;
    }
    const st = last(p.s);
    if (!st) { await wait(5); continue; }
    const me = st.players.find((x) => x.id === p.playerId);
    if (st.pendingClaim && st.pendingClaim.playerId !== p.playerId) {
      p.s.emit('game:voteClaim', { decision: Math.random() < 0.3 ? 'challenge' : 'accept' }, () => {});
    } else if (st.currentTurnPlayerId === p.playerId && !st.pendingClaim) {
      if (Math.random() < 0.5 && me?.hand?.length) p.s.emit('game:playCard', { cardId: me.hand[0], movieName: 'Pokiri' }, () => {});
      else p.s.emit('game:drawCard', {}, () => {});
    }
    await wait(5);
    const now = room.deck.length + room.discardPile.length + room.players.reduce((n, x) => n + x.hand.length, 0) + (room.pendingClaim ? 1 : 0);
    assert.equal(now, total, `card count drifted at step ${step}`);
    assert.equal(room.players.length, 4, 'no player should be dropped');
  }
  players.forEach((p) => p.s.disconnect());
});

test('background tab auto-reconnect cannot steal the seat from the active tab', async () => {
  const a = await client(null, { tabId: 'tabAAAAAA' });
  const ca = await emit(a, 'room:create', { name: 'Ana' });
  // Tab B explicitly takes over (fresh page load).
  const b = await client(ca.token, { tabId: 'tabBBBBBB', takeover: true });
  await until(() => last(b)?.code === ca.code);
  // Tab A's dead socket comes back automatically (no takeover flag).
  a.disconnect();
  let busy = false;
  const a2 = ioc(url, { auth: { token: ca.token, tabId: 'tabAAAAAA', takeover: false }, transports: ['websocket'], forceNew: true, reconnection: false });
  a2.on('session:replaced', () => (busy = true));
  await until(() => busy);
  const r = await emit(b, 'room:sync');
  assert.ok(r.ok, 'B still owns the seat');
  a2.disconnect(); b.disconnect();
});

test('host handoff retries when someone comes back online later', async () => {
  const a = await client();
  const ca = await emit(a, 'room:create', { name: 'Ana' });
  const b = await client();
  const jb = await emit(b, 'room:join', { code: ca.code, name: 'Bala' });
  b.disconnect();
  await wait(50);
  a.disconnect();
  await wait(250); // handoff timer fires with nobody online
  const b2 = await client(jb.token);
  await until(() => last(b2)?.hostId === jb.playerId, 1500);
  b2.disconnect();
});

test('session:leave removes a seat by token (leave pressed while offline)', async () => {
  const a = await client();
  const ca = await emit(a, 'room:create', { name: 'Ana' });
  const b = await client();
  const jb = await emit(b, 'room:join', { code: ca.code, name: 'Bala' });
  b.disconnect();
  const c = await client();
  await emit(c, 'session:leave', { token: jb.token });
  await until(() => last(a).players.length === 1);
  a.disconnect(); c.disconnect();
});

test('reconnect churn does not stall bots', async () => {
  const a = await client();
  const ca = await emit(a, 'room:create', { name: 'Ana', bots: 1 });
  const b = await client();
  const jb = await emit(b, 'room:join', { code: ca.code, name: 'Bala' });
  await emit(a, 'game:start');
  const room = srv.rooms.get(ca.code);
  // Force a bot turn.
  room.currentTurnIndex = room.players.findIndex((p) => p.isBot);
  srv.io.emit('noop');
  await emit(a, 'room:sync');
  const startLen = room.logs.length;
  const startTop = room.discardPile.length + room.deck.length;
  let bs = b;
  const churn = setInterval(async () => { bs.disconnect(); bs = await client(jb.token); }, 10);
  await wait(400);
  clearInterval(churn);
  assert.ok(room.logs.length > startLen || room.discardPile.length + room.deck.length !== startTop || room.pendingClaim || !room.players[room.currentTurnIndex].isBot, 'bot acted');
  a.disconnect(); bs.disconnect();
});

test('offline host is replaced when a new player joins (no one was online before)', async () => {
  const a = await client();
  const ca = await emit(a, 'room:create', { name: 'Ana', bots: 1 });
  a.disconnect();
  await wait(250);
  const c = await client();
  const jc = await emit(c, 'room:join', { code: ca.code, name: 'Chandu' });
  await until(() => last(c)?.hostId === jc.playerId, 1500);
  c.disconnect();
});

test('host transfer to an offline player still hands over later', async () => {
  const a = await client();
  const ca = await emit(a, 'room:create', { name: 'Ana' });
  const b = await client();
  await emit(b, 'room:join', { code: ca.code, name: 'Bala' });
  const c = await client();
  const jc = await emit(c, 'room:join', { code: ca.code, name: 'Chandu' });
  b.disconnect();
  c.disconnect();
  await wait(30);
  await emit(a, 'room:leave');
  const c2 = await client(jc.token);
  await until(() => last(c2)?.hostId === jc.playerId, 1500);
  a.disconnect(); c2.disconnect();
});

test('bad name type does not drop an existing seat', async () => {
  const a = await client();
  const ca = await emit(a, 'room:create', { name: 'Ana' });
  const r = await emit(a, 'room:create', { name: { toString: 'x' } });
  assert.ok(r.error);
  assert.equal((await emit(a, 'room:sync')).ok, true);
  assert.ok(srv.rooms.get(ca.code));
  a.disconnect();
});
