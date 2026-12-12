/**
 * Pure game rules for TFI Banisa. No timers, no sockets: every function takes a
 * room object, mutates it, and returns a result. The socket layer (server/app.js)
 * owns timers and networking, which keeps this file easy to unit-test.
 *
 * Invariant (checked in tests): every card id is in exactly one place —
 * the deck, the discard pile, a player's hand, or the pending claim.
 */
import { randomInt } from 'crypto';
import { CHARACTER_MAP, findSharedMovies, verifySharedMovie } from '../shared/tfiData.js';
import {
  CLAIM_SECONDS,
  DEFAULT_DIFFICULTY,
  DIFFICULTIES,
  HAND_SIZES,
  MAX_PLAYERS,
  MIN_PLAYERS,
  TURN_SECONDS,
  VERIFICATION_MODES,
  cardPoolFor,
  getDifficulty,
  isDifficulty
} from '../shared/modes.js';

/** An offline player's turn is cut short so the table isn't held up. */
export const OFFLINE_TURN_MS = 10 * 1000;

const BOT_NAMES = ['Brahmi Bot', 'Jakkanna Bot', 'Guruji Bot', 'Power Bot', 'Rebel Bot', 'Icon Bot', 'Rowdy Bot'];

const AVATAR_COLORS = ['#f5c542', '#f472b6', '#38d9a9', '#60a5fa', '#fb923c', '#c084fc', '#f87171', '#a3e635'];

const MAX_LOGS = 40;
export const NAME_MAX = 20;
export const MOVIE_MAX = 80;

// ---------------------------------------------------------------- helpers

export function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) code += chars[randomInt(0, chars.length)];
  return code;
}

/** Strip control chars / angle brackets, collapse whitespace, clamp length. */
export function cleanText(value, max) {
  return (typeof value === 'string' ? value : '')
    .replace(/[\u0000-\u001f\u007f<>]|\p{Cf}/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function uniqueName(room, wanted) {
  const taken = new Set(room.players.map((p) => p.name.toLowerCase()));
  if (!taken.has(wanted.toLowerCase())) return wanted;
  for (let n = 2; n < 100; n++) {
    const candidate = `${wanted.slice(0, NAME_MAX - 3)} ${n}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
  return `${wanted.slice(0, NAME_MAX - 5)} ${randomInt(100, 999)}`;
}

function nextAvatarColor(room) {
  const used = new Set(room.players.map((p) => p.avatarColor));
  return AVATAR_COLORS.find((c) => !used.has(c)) || AVATAR_COLORS[room.players.length % AVATAR_COLORS.length];
}

function makePlayer(room, { id, name, isBot }) {
  return {
    id,
    name: uniqueName(room, name),
    isBot: Boolean(isBot),
    avatarColor: nextAvatarColor(room),
    hand: [],
    connected: true,
    score: 0
  };
}

export function addLog(room, text) {
  room.lastAction = text;
  room.logs.unshift({
    id: `${Date.now().toString(36)}-${randomInt(0, 1e6).toString(36)}`,
    text,
    at: Date.now()
  });
  if (room.logs.length > MAX_LOGS) room.logs.length = MAX_LOGS;
}

function charName(id) {
  return CHARACTER_MAP[id]?.name || id;
}


// ---------------------------------------------------------------- room setup

export function createRoom(code, host, settings = {}) {
  const room = {
    code,
    hostId: host.id,
    status: 'lobby', // 'lobby' | 'playing' | 'finished'
    round: 1,
    settings: { handSize: 6, verificationMode: 'classic', difficulty: DEFAULT_DIFFICULTY },
    players: [],
    deck: [],
    discardPile: [],
    currentTurnIndex: 0,
    pendingClaim: null,
    winner: null,
    turnDeadline: null,
    recentlyDealt: new Set(),
    lastAction: '',
    logs: [],
    createdAt: Date.now()
  };
  const hostName = cleanText(host.name, NAME_MAX) || 'Host';
  room.players.push(makePlayer(room, { id: host.id, name: hostName, isBot: false }));
  addLog(room, `${room.players[0].name} opened table ${code}`);
  updateSettings(room, settings, { silent: true });
  return room;
}

/** Validates and applies host settings. Unknown / invalid values are ignored. */
export function updateSettings(room, settings = {}, { silent = false } = {}) {
  if (room.status === 'playing') return { error: 'Settings can only change between rounds' };
  if (!settings || typeof settings !== 'object') return { error: 'Invalid settings' };
  const s = room.settings;
  const handSize = Number(settings.handSize);
  if (HAND_SIZES.includes(handSize)) s.handSize = handSize;
  if (VERIFICATION_MODES.includes(settings.verificationMode)) s.verificationMode = settings.verificationMode;
  if (isDifficulty(settings.difficulty) && settings.difficulty !== s.difficulty) {
    s.difficulty = settings.difficulty;
    if (!silent) addLog(room, `Difficulty set to ${DIFFICULTIES[s.difficulty].name}`);
  }
  return { ok: true };
}

export function addHumanPlayer(room, { id, name }) {
  if (room.status !== 'lobby') return { error: 'Game already in progress — wait for the next round.' };
  if (room.players.length >= MAX_PLAYERS) return { error: `Table is full (max ${MAX_PLAYERS} players)` };
  if (room.players.some((p) => p.id === id)) return { ok: true, already: true };
  const clean = cleanText(name, NAME_MAX) || 'Player';
  const player = makePlayer(room, { id, name: clean, isBot: false });
  room.players.push(player);
  addLog(room, `${player.name} joined the table`);
  return { ok: true, player };
}

export function addBotToRoom(room, id) {
  if (room.status !== 'lobby') return { error: 'Add bots between rounds' };
  if (room.players.length >= MAX_PLAYERS) return { error: `Table is full (max ${MAX_PLAYERS} players)` };
  const used = new Set(room.players.map((p) => p.name));
  const name = BOT_NAMES.find((n) => !used.has(n)) || `TFI Bot ${room.players.length + 1}`;
  const botId = id || `bot-${Date.now().toString(36)}-${randomInt(0, 1e6).toString(36)}`;
  const bot = makePlayer(room, { id: botId, name, isBot: true });
  room.players.push(bot);
  addLog(room, `${bot.name} joined the table`);
  return { ok: true, player: bot };
}

export function setPlayerConnected(room, playerId, connected) {
  const p = room.players.find((x) => x.id === playerId);
  if (!p || p.connected === connected) return false;
  p.connected = connected;
  // If the player whose turn it is drops, don't make everyone wait a full turn.
  if (!connected && room.status === 'playing' && !room.pendingClaim && currentPlayer(room)?.id === playerId) {
    room.turnDeadline = Math.min(room.turnDeadline || Infinity, Date.now() + OFFLINE_TURN_MS);
  }
  addLog(room, connected ? `${p.name} reconnected` : `${p.name} lost connection — holding their seat`);
  return true;
}

/**
 * Players (other than the claimant) whose vote we wait for. Offline humans
 * still in their grace period count too: a quick tab switch must not let a
 * bluff slip through. The claim timer auto-accepts if they don't come back.
 */
export function eligibleVoters(room, claimantId) {
  return room.players.filter((p) => !p.isBot && p.id !== claimantId);
}

export function removePlayerFromRoom(room, playerId, reason = 'left the table') {
  const idx = room.players.findIndex((p) => p.id === playerId);
  if (idx === -1) return { error: 'Player not found' };
  const [removed] = room.players.splice(idx, 1);
  addLog(room, `${removed.name} ${reason}`);

  // Cards go back to the bottom of the deck so nothing is lost.
  if (removed.hand.length) room.deck.push(...removed.hand);
  removed.hand = [];

  if (room.hostId === playerId && room.players.length > 0) {
    const nextHost = room.players.find((p) => !p.isBot && p.connected) || room.players.find((p) => !p.isBot);
    if (nextHost) {
      room.hostId = nextHost.id;
      addLog(room, `${nextHost.name} is now the host`);
    }
  }

  if (room.status === 'finished' && room.players.length < MIN_PLAYERS) {
    endRoundWithoutWinner(room, 'Not enough players left for another round.');
    return { ok: true, ended: true };
  }
  if (room.status !== 'playing') return { ok: true };

  if (room.players.length < MIN_PLAYERS) {
    endRoundWithoutWinner(room, 'Not enough players left — round ended.');
    return { ok: true, ended: true };
  }

  const claim = room.pendingClaim;
  if (claim && claim.playerId === playerId) {
    room.deck.push(claim.cardId);
    room.pendingClaim = null;
    room.claimDeadline = null;
    addLog(room, `${removed.name}'s claim was cancelled`);
  }

  // Keep the turn pointing at the right person after the splice.
  if (idx < room.currentTurnIndex) {
    room.currentTurnIndex -= 1;
  } else if (idx === room.currentTurnIndex) {
    if (room.currentTurnIndex >= room.players.length) room.currentTurnIndex = 0;
    if (!room.pendingClaim) resetTurnDeadline(room);
  }

  if (room.pendingClaim) resolveClaimIfReady(room);
  return { ok: true };
}

function endRoundWithoutWinner(room, message) {
  for (const p of room.players) {
    room.deck.push(...p.hand);
    p.hand = [];
  }
  if (room.pendingClaim) room.deck.push(room.pendingClaim.cardId);
  room.status = 'lobby';
  room.pendingClaim = null;
  room.claimDeadline = null;
  room.turnDeadline = null;
  room.winner = null;
  room.discardPile = [];
  room.deck = [];
  addLog(room, message);
}

// ---------------------------------------------------------------- turns

function resetTurnDeadline(room, now = Date.now()) {
  if (room.status !== 'playing' || room.pendingClaim) {
    room.turnDeadline = null;
    return;
  }
  const cur = currentPlayer(room);
  const offline = cur && !cur.isBot && !cur.connected;
  room.turnDeadline = now + (offline ? OFFLINE_TURN_MS : TURN_SECONDS * 1000);
}

function advanceTurn(room) {
  if (room.players.length === 0) return;
  room.currentTurnIndex = (room.currentTurnIndex + 1) % room.players.length;
  resetTurnDeadline(room);
}

export function currentPlayer(room) {
  return room.players[room.currentTurnIndex] || null;
}

export function startGame(room) {
  if (room.status === 'playing') return { error: 'Round already in progress' };
  if (room.players.length < MIN_PLAYERS) {
    return { error: 'Need at least 2 players (or add an AI Bot) to start!' };
  }
  const { handSize, difficulty } = room.settings;
  const neededForDeal = room.players.length * handSize + 1;
  // Easy/Medium use a smaller pool; top it up if a big table needs more cards
  // (deal + at least 12 to draw from).
  const allIds = cardPoolFor(difficulty, neededForDeal + 12);
  const poolSet = new Set(allIds);
  for (const id of room.recentlyDealt) if (!poolSet.has(id)) room.recentlyDealt.delete(id);

  // Prefer cards that were not dealt last round so rounds feel different.
  let fresh = shuffle(allIds.filter((id) => !room.recentlyDealt.has(id)));
  if (fresh.length < neededForDeal) {
    room.recentlyDealt.clear();
    fresh = shuffle(allIds);
  }
  const used = shuffle(allIds.filter((id) => room.recentlyDealt.has(id)));
  const deck = [...fresh, ...used];

  room.activePoolSize = allIds.length;
  for (const player of room.players) {
    player.hand = deck.splice(0, handSize);
    for (const cid of player.hand) room.recentlyDealt.add(cid);
  }

  const firstCard = deck.shift();
  room.recentlyDealt.add(firstCard);
  room.deck = deck;
  room.discardPile = [{ charId: firstCard, playedBy: 'Table', movieName: 'Opening Card', verified: true }];
  // Rotate who starts each round so the host doesn't always go first.
  room.currentTurnIndex = (room.round - 1) % room.players.length;
  room.pendingClaim = null;
  room.claimDeadline = null;
  room.winner = null;
  room.status = 'playing';
  resetTurnDeadline(room);

  addLog(
    room,
    `Round ${room.round} (${getDifficulty(difficulty).name} · ${allIds.length} cards) started! Opening card: ${charName(firstCard)}`
  );
  return { ok: true };
}

export function nextRound(room) {
  if (room.status !== 'finished') return { error: 'Round is not finished yet' };
  if (room.players.length < MIN_PLAYERS) return { error: 'Need at least 2 players (add an AI Bot)' };
  room.round += 1;
  room.status = 'lobby';
  return startGame(room);
}

export function returnToLobby(room) {
  if (room.status === 'lobby') return { ok: true };
  endRoundWithoutWinner(room, 'Host returned the table to the lobby');
  return { ok: true };
}

function drawOneCard(room) {
  if (room.deck.length === 0) {
    if (room.discardPile.length <= 1) return null;
    const top = room.discardPile.pop();
    room.deck = shuffle(room.discardPile.map((d) => d.charId));
    room.discardPile = [top];
    addLog(room, 'Discard pile reshuffled into the deck!');
  }
  return room.deck.shift() || null;
}

function assertTurn(room, playerId) {
  if (room.status !== 'playing') return { error: 'Game is not active' };
  if (room.pendingClaim) return { error: 'Wait for the current claim to be resolved' };
  const cur = currentPlayer(room);
  if (!cur || cur.id !== playerId) return { error: 'Not your turn' };
  return { player: cur };
}

export function drawCardAction(room, playerId) {
  const check = assertTurn(room, playerId);
  if (check.error) return check;
  const cardId = drawOneCard(room);
  if (cardId) {
    check.player.hand.push(cardId);
    addLog(room, `${check.player.name} had no match and drew a card`);
  } else {
    addLog(room, `${check.player.name} passed (deck empty)`);
  }
  advanceTurn(room);
  return { ok: true, cardId };
}

export function skipTurnTimeout(room) {
  if (room.status !== 'playing' || room.pendingClaim || room.players.length === 0) return null;
  const cur = currentPlayer(room);
  const secs = TURN_SECONDS;
  if (cur) {
    const penalty = drawOneCard(room);
    if (penalty) cur.hand.push(penalty);
    addLog(room, `⏱️ ${cur.name} ran out of time (${secs}s)${penalty ? ' — drew 1 penalty card' : ''} & turn skipped`);
  }
  advanceTurn(room);
  return { ok: true };
}

// ---------------------------------------------------------------- claims

export function playCardAction(room, playerId, cardId, movieName) {
  const check = assertTurn(room, playerId);
  if (check.error) return check;
  const player = check.player;

  const cardIdx = player.hand.indexOf(cardId);
  if (cardIdx === -1) return { error: 'Card not in your hand' };

  const movie = cleanText(movieName, MOVIE_MAX);
  if (!movie) return { error: 'Please name the movie!' };

  const topCard = room.discardPile[room.discardPile.length - 1];
  const dbCheck = verifySharedMovie(topCard.charId, cardId, movie);
  const claimedTitle = dbCheck.matched ? dbCheck.movie.title : movie;

  player.hand.splice(cardIdx, 1);
  room.claimSeq = (room.claimSeq || 0) + 1;
  const claim = {
    id: room.claimSeq,
    playerId,
    playerName: player.name,
    cardId,
    movieName: claimedTitle,
    dbMatch: dbCheck.matched,
    dbMovieTitle: dbCheck.movie?.title || null,
    votes: {},
    createdAt: Date.now()
  };

  // Nobody to vote (solo vs bots, or everyone else is offline) → bots accept.
  if (eligibleVoters(room, playerId).length === 0) {
    return finalizeClaimAccept(room, claim);
  }

  room.pendingClaim = claim;
  room.turnDeadline = null;
  room.claimDeadline = Date.now() + CLAIM_SECONDS * 1000;
  const dbNote =
    room.settings.verificationMode === 'verified' ? (dbCheck.matched ? ' [✓ TFI DB Verified]' : ' [⚠ Not in TFI DB]') : '';
  addLog(room, `${player.name} played ${charName(cardId)} claiming "${claimedTitle}"${dbNote} — Accept or Challenge?`);
  return { ok: true, pending: true };
}

export function finalizeClaimAccept(room, claim, note) {
  const player = room.players.find((p) => p.id === claim.playerId);
  room.discardPile.push({
    charId: claim.cardId,
    playedBy: claim.playerName,
    movieName: claim.movieName,
    verified: Boolean(claim.dbMatch)
  });
  room.pendingClaim = null;
  room.claimDeadline = null;
  addLog(room, `${note ? `${note}! ` : 'Accepted! '}${claim.playerName} matched ${charName(claim.cardId)} via "${claim.movieName}"`);

  if (player && player.hand.length === 0) {
    room.status = 'finished';
    room.winner = { id: player.id, name: player.name };
    player.score += 1;
    room.turnDeadline = null;
    addLog(room, `🏆 ${player.name} emptied their hand and won Round ${room.round}!`);
    return { ok: true, accepted: true, won: true };
  }

  // Keep turn order anchored to the claimant even if seats changed meanwhile.
  const claimantIdx = room.players.findIndex((p) => p.id === claim.playerId);
  if (claimantIdx !== -1) room.currentTurnIndex = claimantIdx;
  advanceTurn(room);
  return { ok: true, accepted: true };
}

function rejectClaim(room, claim, message) {
  const claimant = room.players.find((p) => p.id === claim.playerId);
  if (claimant) {
    claimant.hand.push(claim.cardId);
    const penalty = drawOneCard(room);
    if (penalty) claimant.hand.push(penalty);
  } else {
    room.deck.push(claim.cardId);
  }
  room.pendingClaim = null;
  room.claimDeadline = null;
  addLog(room, `${message} — ${claim.playerName} takes the card back + 1 penalty card.`);
  const claimantIdx = room.players.findIndex((p) => p.id === claim.playerId);
  if (claimantIdx !== -1) room.currentTurnIndex = claimantIdx;
  advanceTurn(room);
  return { ok: true, rejected: true };
}

/** Accept the pending claim if every eligible voter has accepted. */
export function resolveClaimIfReady(room) {
  const claim = room.pendingClaim;
  if (!claim) return null;
  const voters = eligibleVoters(room, claim.playerId);
  if (voters.every((p) => claim.votes[p.id] === 'accept')) {
    return finalizeClaimAccept(room, claim);
  }
  return null;
}

export function claimTimeout(room) {
  if (!room.pendingClaim) return null;
  addLog(room, 'No challenge in time — claim auto-accepted');
  return finalizeClaimAccept(room, room.pendingClaim);
}

export function voteClaimAction(room, voterId, decision, claimId) {
  const claim = room.pendingClaim;
  if (!claim) return { error: 'That play was already decided', stale: true };
  // A vote for an earlier claim must never land on a newer one.
  if (claimId != null && Number(claimId) !== claim.id) {
    return { error: 'That play was already decided', stale: true };
  }
  if (voterId === claim.playerId) return { error: 'You cannot vote on your own play' };
  const voter = room.players.find((p) => p.id === voterId);
  if (!voter || voter.isBot) return { error: 'Player not found' };

  if (decision === 'challenge') {
    if (claim.dbMatch) {
      return finalizeClaimAccept(room, claim, `${voter.name} challenged, but the TFI DB verified "${claim.dbMovieTitle}"`);
    }
    return rejectClaim(room, claim, `❌ ${voter.name} challenged ${claim.playerName}'s "${claim.movieName}"`);
  }

  if (decision === 'accept') {
    claim.votes[voterId] = 'accept';
    return resolveClaimIfReady(room) || { ok: true, waiting: true };
  }

  return { error: 'Invalid vote' };
}

// ---------------------------------------------------------------- bots

export function runBotTurn(room) {
  if (room.status !== 'playing' || room.pendingClaim) return null;
  const cur = currentPlayer(room);
  if (!cur || !cur.isBot) return null;

  const topCard = room.discardPile[room.discardPile.length - 1];
  const playable = shuffle(cur.hand)
    .map((cardId) => ({ cardId, matches: findSharedMovies(topCard.charId, cardId) }))
    .filter((x) => x.matches.length > 0);

  if (playable.length > 0) {
    const pick = playable[0];
    const film = pick.matches[randomInt(0, pick.matches.length)];
    return playCardAction(room, cur.id, pick.cardId, film.title);
  }
  return drawCardAction(room, cur.id);
}

// ---------------------------------------------------------------- views

/** What one player is allowed to see. Other players' hands are never sent. */
export function sanitizeRoomForPlayer(room, viewerId, now = Date.now()) {
  const topCard = room.discardPile[room.discardPile.length - 1] || null;
  const claim = room.pendingClaim;
  const showDb = room.settings.verificationMode === 'verified';
  const cur = room.status === 'playing' ? currentPlayer(room) : null;

  return {
    code: room.code,
    hostId: room.hostId,
    status: room.status,
    round: room.round,
    settings: { ...room.settings },
    poolSize: room.status === 'lobby' ? cardPoolFor(room.settings.difficulty).length : room.activePoolSize,
    deckCount: room.deck.length,
    topCard,
    recentPlays: room.discardPile.slice(-5).reverse(),
    discardCount: room.discardPile.length,
    currentTurnPlayerId: cur?.id || null,
    turnRemainingMs: room.turnDeadline ? Math.max(0, room.turnDeadline - now) : null,
    claimRemainingMs: claim && room.claimDeadline ? Math.max(0, room.claimDeadline - now) : null,
    pendingClaim: claim
      ? {
          id: claim.id,
          playerId: claim.playerId,
          playerName: claim.playerName,
          cardId: claim.cardId,
          movieName: claim.movieName,
          dbMatch: showDb ? claim.dbMatch : undefined,
          acceptedBy: Object.keys(claim.votes),
          waitingOn: eligibleVoters(room, claim.playerId)
            .filter((p) => claim.votes[p.id] !== 'accept')
            .map((p) => p.id)
        }
      : null,
    winner: room.winner,
    lastAction: room.lastAction,
    logs: room.logs,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      isBot: p.isBot,
      avatarColor: p.avatarColor,
      handCount: p.hand.length,
      hand: p.id === viewerId ? [...p.hand] : undefined,
      score: p.score,
      connected: p.connected
    }))
  };
}

/** Test/debug helper: count every card across all locations. */
export function countCards(room) {
  const all = [
    ...room.deck,
    ...room.discardPile.map((d) => d.charId),
    ...room.players.flatMap((p) => p.hand),
    ...(room.pendingClaim ? [room.pendingClaim.cardId] : [])
  ];
  return { total: all.length, unique: new Set(all).size };
}
