import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../server/gameEngine.js';
import { cardPoolFor, DIFFICULTIES, EASE_RANKING } from '../shared/modes.js';
import { CHARACTERS, findSharedMovies } from '../shared/tfiData.js';

const mk = (n = 3, settings = {}) => {
  const room = E.createRoom('ABCDE', { id: 'h', name: 'Host' }, settings);
  for (let i = 1; i < n; i++) E.addHumanPlayer(room, { id: `p${i}`, name: `P${i}` });
  return room;
};
const conserved = (room, expected) => {
  const c = E.countCards(room);
  assert.equal(c.total, c.unique, 'duplicate card detected');
  if (expected != null) assert.equal(c.total, expected, 'card lost or created');
};

test('difficulty pools: hard = all, easy ⊂ medium ⊂ hard, easy is denser', () => {
  assert.equal(cardPoolFor('hard').length, CHARACTERS.length);
  assert.equal(new Set(EASE_RANKING).size, CHARACTERS.length);
  const easy = cardPoolFor('easy'), med = cardPoolFor('medium');
  assert.ok(easy.length < med.length && med.length < CHARACTERS.length);
  assert.ok(easy.every((id) => med.includes(id)));
  const density = (pool) => {
    let m = 0, n = 0;
    for (const a of pool) for (const b of pool) if (a !== b) { n++; if (findSharedMovies(a, b).length) m++; }
    return m / n;
  };
  assert.ok(density(easy) > density(med) && density(med) > density(cardPoolFor('hard')));
});

test('easy deck only uses easy cards; tops up for 8 players × 8 cards', () => {
  const room = mk(2, { difficulty: 'easy', handSize: 6 });
  E.startGame(room);
  const easy = new Set(cardPoolFor('easy'));
  const all = [...room.deck, ...room.players.flatMap((p) => p.hand), room.discardPile[0].charId];
  assert.ok(all.every((id) => easy.has(id)));
  assert.equal(all.length, DIFFICULTIES.easy.poolSize);

  const big = mk(8, { difficulty: 'easy', handSize: 8 });
  assert.ok(E.startGame(big).ok);
  assert.ok(big.deck.length >= 12);
  conserved(big);
});

test('settings validation ignores junk', () => {
  const room = mk(2);
  E.updateSettings(room, { handSize: 999, difficulty: 'nightmare', verificationMode: 'x' });
  assert.deepEqual(room.settings, { handSize: 6, verificationMode: 'classic', difficulty: 'medium' });
  E.updateSettings(room, { handSize: '4', difficulty: 'hard' });
  assert.equal(room.settings.handSize, 4);
  assert.equal(room.settings.difficulty, 'hard');
  E.startGame(room);
  assert.ok(E.updateSettings(room, { handSize: 8 }).error);
});

test('names are cleaned and de-duplicated', () => {
  const room = mk(1);
  E.addHumanPlayer(room, { id: 'a', name: '  <b>Host</b>  ' });
  assert.ok(!/[<>]/.test(room.players[1].name));
  assert.ok(room.players[1].name.length <= E.NAME_MAX);
  E.addHumanPlayer(room, { id: 'b', name: 'Host' });
  assert.equal(room.players[2].name, 'Host 2');
});

test('removing a player before the current turn keeps the same player on turn', () => {
  const room = mk(4, { difficulty: 'hard' });
  E.startGame(room);
  const total = E.countCards(room).total;
  room.currentTurnIndex = 2;
  const onTurn = room.players[2].id;
  E.removePlayerFromRoom(room, room.players[0].id);
  assert.equal(E.currentPlayer(room).id, onTurn);
  conserved(room, total);
});

test('claimant leaving mid-claim returns card to deck', () => {
  const room = mk(3);
  E.startGame(room);
  const total = E.countCards(room).total;
  const cur = E.currentPlayer(room);
  E.playCardAction(room, cur.id, cur.hand[0], 'Some Film');
  assert.ok(room.pendingClaim);
  E.removePlayerFromRoom(room, cur.id);
  assert.equal(room.pendingClaim, null);
  conserved(room, total);
});

test('offline voter keeps the claim open (no free pass for bluffs); timeout auto-accepts', () => {
  const room = mk(3);
  E.startGame(room);
  const cur = E.currentPlayer(room);
  const [v1, v2] = room.players.filter((p) => p.id !== cur.id);
  E.playCardAction(room, cur.id, cur.hand[0], 'Film');
  E.voteClaimAction(room, v1.id, 'accept', room.pendingClaim.id);
  E.setPlayerConnected(room, v2.id, false);
  assert.ok(room.pendingClaim, 'still waiting on the offline voter');
  E.claimTimeout(room);
  assert.equal(room.pendingClaim, null);
});

test('prototype-key difficulty is rejected', () => {
  for (const bad of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
    const room = E.createRoom('ABCDE', { id: 'h', name: 'H' }, { difficulty: bad });
    E.updateSettings(room, { difficulty: bad });
    assert.equal(room.settings.difficulty, 'medium');
    E.addBotToRoom(room);
    E.startGame(room);
    assert.ok(room.players[0].hand.length > 0);
    assert.ok(room.discardPile[0].charId);
  }
});

test('stale vote for an earlier claim does not hit the next claim', () => {
  const room = mk(3);
  E.startGame(room);
  const p1 = E.currentPlayer(room);
  E.playCardAction(room, p1.id, p1.hand[0], 'Film A');
  const firstId = room.pendingClaim.id;
  E.claimTimeout(room);
  const p2 = E.currentPlayer(room);
  E.playCardAction(room, p2.id, p2.hand[0], 'Film B');
  const voter = room.players.find((p) => p.id !== p2.id);
  const res = E.voteClaimAction(room, voter.id, 'challenge', firstId);
  assert.ok(res.stale);
  assert.ok(room.pendingClaim, 'second claim untouched');
});

test('next round after opponent left returns to lobby cleanly', () => {
  const room = mk(2);
  E.startGame(room);
  room.status = 'finished';
  E.removePlayerFromRoom(room, 'p1');
  assert.equal(room.status, 'lobby');
  assert.ok(E.nextRound(room).error);
  assert.equal(room.players[0].hand.length, 0);
});

test('offline current player gets a short turn', () => {
  const room = mk(2);
  E.startGame(room);
  const cur = E.currentPlayer(room);
  E.setPlayerConnected(room, cur.id, false);
  assert.ok(room.turnDeadline - Date.now() <= E.OFFLINE_TURN_MS + 50);
});

test('names strip invisible / bidi characters', () => {
  const room = mk(1);
  E.addHumanPlayer(room, { id: 'z', name: 'Ab\u200b\u202Ec' });
  assert.equal(room.players[1].name, 'Abc');
});

test('challenge on non-DB claim: card back + penalty, turn passes', () => {
  const room = mk(2);
  E.startGame(room);
  const total = E.countCards(room).total;
  const cur = E.currentPlayer(room);
  const other = room.players.find((p) => p.id !== cur.id);
  const before = cur.hand.length;
  E.playCardAction(room, cur.id, cur.hand[0], 'Definitely Not A Real Film');
  E.voteClaimAction(room, other.id, 'challenge');
  assert.equal(cur.hand.length, before + 1);
  assert.equal(E.currentPlayer(room).id, other.id);
  conserved(room, total);
});

test('vote-mode view hides dbMatch; other hands never leak', () => {
  const room = mk(2);
  E.startGame(room);
  const cur = E.currentPlayer(room);
  E.playCardAction(room, cur.id, cur.hand[0], 'x film');
  const other = room.players.find((p) => p.id !== cur.id);
  const view = E.sanitizeRoomForPlayer(room, other.id);
  assert.equal(view.pendingClaim.dbMatch, undefined);
  assert.equal(view.players.find((p) => p.id === cur.id).hand, undefined);
  assert.ok(Array.isArray(view.players.find((p) => p.id === other.id).hand));
});

test('bots-only simulation: 300 random games finish with cards conserved', () => {
  for (let g = 0; g < 300; g++) {
    const diff = ['easy', 'medium', 'hard'][g % 3];
    const room = E.createRoom('SIMUL', { id: 'h', name: 'H' }, { difficulty: diff, handSize: [4, 6, 8][g % 3] });
    const bots = 1 + (g % 6);
    for (let i = 0; i < bots; i++) E.addBotToRoom(room);
    E.removePlayerFromRoom(room, 'h'); // only bots remain
    room.hostId = room.players[0].id;
    if (room.players.length < 2) continue;
    E.startGame(room);
    const total = E.countCards(room).total;
    let steps = 0;
    while (room.status === 'playing' && steps < 100000) {
      E.runBotTurn(room);
      steps++;
    }
    conserved(room, total);
    assert.ok(steps < 100000, `game ${g} (${diff}) did not finish`);
  }
});
