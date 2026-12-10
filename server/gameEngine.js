import { randomInt } from 'crypto';
import { CHARACTERS, CHARACTER_MAP, findSharedMovies, verifySharedMovie } from '../shared/tfiData.js';

const BOT_NAMES = [
  'Brahmi Bot',
  'Jakkanna Bot',
  'Guruji Bot',
  'Power Bot',
  'Rebel Bot',
  'Icon Bot',
  'Rowdy Bot'
];

const AVATAR_COLORS = [
  '#f5c542',
  '#f472b6',
  '#38d9a9',
  '#60a5fa',
  '#fb923c',
  '#c084fc',
  '#f87171',
  '#a3e635'
];

export function shuffle(arr) {
  const copy = [...arr];
  for (let pass = 0; pass < 2; pass++) {
    for (let i = copy.length - 1; i > 0; i--) {
      const j = randomInt(0, i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
  }
  return copy;
}

export function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function createRoom(code, hostId, hostName) {
  return {
    code,
    hostId,
    status: 'lobby',
    round: 1,
    settings: {
      handSize: 6,
      verificationMode: 'classic', // 'classic' | 'verified'
      maxPlayers: 8
    },
    players: [
      {
        id: hostId,
        name: hostName.trim().slice(0, 20) || 'Host',
        isBot: false,
        avatarColor: AVATAR_COLORS[0],
        hand: [],
        connected: true,
        score: 0
      }
    ],
    deck: [],
    discardPile: [],
    currentTurnIndex: 0,
    pendingClaim: null,
    winner: null,
    lastAction: `${hostName} opened the table`,
    logs: [`${hostName} opened room ${code}`]
  };
}

export function addLog(room, text) {
  room.lastAction = text;
  room.logs.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    text,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  });
  if (room.logs.length > 30) room.logs.length = 30;
}

export function addBotToRoom(room) {
  if (room.players.length >= room.settings.maxPlayers) {
    return { error: 'Table is full (max 8 players)' };
  }
  const usedNames = new Set(room.players.map((p) => p.name));
  const available = BOT_NAMES.find((n) => !usedNames.has(n)) || `TFI Bot ${room.players.length + 1}`;
  const botId = `bot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  room.players.push({
    id: botId,
    name: available,
    isBot: true,
    avatarColor: AVATAR_COLORS[room.players.length % AVATAR_COLORS.length],
    hand: [],
    connected: true,
    score: 0
  });
  addLog(room, `${available} joined the table`);
  return { ok: true };
}

export function removePlayerFromRoom(room, playerId) {
  const idx = room.players.findIndex((p) => p.id === playerId);
  if (idx === -1) return;
  const [removed] = room.players.splice(idx, 1);
  addLog(room, `${removed.name} left the table`);

  if (room.hostId === playerId && room.players.length > 0) {
    const nextHuman = room.players.find((p) => !p.isBot) || room.players[0];
    room.hostId = nextHuman.id;
    addLog(room, `${nextHuman.name} is now the host`);
  }

  if (room.status === 'playing' && room.players.length > 0) {
    if (room.currentTurnIndex >= room.players.length) {
      room.currentTurnIndex = 0;
    }
    if (room.pendingClaim && room.pendingClaim.playerId === playerId) {
      room.pendingClaim = null;
    }
  }
}

export const TURN_TIMEOUT_MS = 60000;

function resetTurnDeadline(room) {
  room.turnDeadline =
    room.status === 'playing' && !room.pendingClaim ? Date.now() + TURN_TIMEOUT_MS : null;
}

export function startGame(room) {
  if (room.players.length < 2) {
    return { error: 'Need at least 2 players (or add an AI Bot) to start!' };
  }
  if (!room.recentlyDealt) room.recentlyDealt = new Set();

  const allIds = CHARACTERS.map((c) => c.id);
  const handSize = Number(room.settings.handSize) || 6;
  const neededForDeal = room.players.length * handSize + 1;

  let fresh = shuffle(allIds.filter((id) => !room.recentlyDealt.has(id)));
  if (fresh.length < neededForDeal) {
    room.recentlyDealt.clear();
    fresh = shuffle(allIds);
  }
  const used = shuffle(allIds.filter((id) => room.recentlyDealt.has(id)));
  const deck = [...fresh, ...used];

  for (const player of room.players) {
    player.hand = deck.splice(0, handSize);
    for (const cid of player.hand) room.recentlyDealt.add(cid);
  }

  const firstCard = deck.shift();
  if (firstCard) room.recentlyDealt.add(firstCard);
  room.deck = deck;
  room.discardPile = [
    {
      charId: firstCard,
      playedBy: 'Table',
      movieName: 'Opening Card',
      verified: true
    }
  ];
  room.currentTurnIndex = 0;
  room.pendingClaim = null;
  room.winner = null;
  room.status = 'playing';
  resetTurnDeadline(room);

  const firstChar = CHARACTER_MAP[firstCard]?.name || firstCard;
  addLog(room, `Round ${room.round} started! Opening card: ${firstChar}`);
  return { ok: true };
}

function drawOneCard(room) {
  if (room.deck.length === 0) {
    if (room.discardPile.length <= 1) return null;
    const top = room.discardPile.pop();
    const recycled = room.discardPile.map((d) => d.charId);
    room.deck = shuffle(recycled);
    room.discardPile = [top];
    addLog(room, 'Discard pile reshuffled into the deck!');
  }
  return room.deck.shift() || null;
}

export function drawCardAction(room, playerId) {
  if (room.status !== 'playing') return { error: 'Game is not active' };
  if (room.pendingClaim) return { error: 'Resolve the current claim first' };

  const currentPlayer = room.players[room.currentTurnIndex];
  if (!currentPlayer || currentPlayer.id !== playerId) {
    return { error: 'Not your turn' };
  }

  const cardId = drawOneCard(room);
  if (cardId) {
    currentPlayer.hand.push(cardId);
    addLog(room, `${currentPlayer.name} had no match and drew a card`);
  } else {
    addLog(room, `${currentPlayer.name} passed (deck empty)`);
  }

  room.currentTurnIndex = (room.currentTurnIndex + 1) % room.players.length;
  resetTurnDeadline(room);
  return { ok: true };
}

export function skipTurnTimeout(room) {
  if (room.status !== 'playing' || room.pendingClaim || room.players.length === 0) return null;
  const currentPlayer = room.players[room.currentTurnIndex];
  if (currentPlayer) {
    const penalty = drawOneCard(room);
    if (penalty) {
      currentPlayer.hand.push(penalty);
      addLog(room, `⏱️ ${currentPlayer.name} ran out of time (60s) — drew 1 penalty card & turn skipped!`);
    } else {
      addLog(room, `⏱️ ${currentPlayer.name} ran out of time (60s) — turn skipped!`);
    }
  }
  room.currentTurnIndex = (room.currentTurnIndex + 1) % room.players.length;
  resetTurnDeadline(room);
  return { ok: true };
}

export function playCardAction(room, playerId, cardId, movieName) {
  if (room.status !== 'playing') return { error: 'Game is not active' };
  if (room.pendingClaim) return { error: 'Wait for the current claim to be resolved' };

  const currentPlayer = room.players[room.currentTurnIndex];
  if (!currentPlayer || currentPlayer.id !== playerId) {
    return { error: 'Not your turn' };
  }

  const cardIdx = currentPlayer.hand.indexOf(cardId);
  if (cardIdx === -1) {
    return { error: 'Card not in your hand' };
  }

  const trimmedMovie = String(movieName || '').trim();
  if (!trimmedMovie) {
    return { error: 'Please name the movie!' };
  }

  const topCard = room.discardPile[room.discardPile.length - 1];
  const dbCheck = verifySharedMovie(topCard.charId, cardId, trimmedMovie);

  // Remove card from hand temporarily and create pendingClaim so players can check/vote
  currentPlayer.hand.splice(cardIdx, 1);

  const otherHumans = room.players.filter((p) => !p.isBot && p.id !== playerId);
  if (otherHumans.length === 0) {
    // Solo vs AI bots: bots auto-accept if DB matches, or if verified mode is off
    return finalizeClaimAccept(room, {
      playerId,
      playerName: currentPlayer.name,
      cardId,
      movieName: dbCheck.matched ? dbCheck.movie.title : trimmedMovie,
      dbMatch: dbCheck.matched
    });
  }

  room.pendingClaim = {
    playerId,
    playerName: currentPlayer.name,
    cardId,
    movieName: dbCheck.matched ? dbCheck.movie.title : trimmedMovie,
    votes: {},
    dbMatch: dbCheck.matched,
    dbMovieTitle: dbCheck.movie?.title || null,
    createdAt: Date.now()
  };
  resetTurnDeadline(room);

  const charName = CHARACTER_MAP[cardId]?.name || cardId;
  const dbNote =
    room.settings.verificationMode === 'verified'
      ? dbCheck.matched
        ? ' [✓ TFI DB Verified]'
        : ' [⚠ Not in TFI DB]'
      : '';
  addLog(
    room,
    `${currentPlayer.name} played ${charName} claiming "${room.pendingClaim.movieName}"${dbNote} — Accept or Challenge?`
  );
  return { ok: true, pending: true };
}

export function finalizeClaimAccept(room, claimData) {
  const player = room.players.find((p) => p.id === claimData.playerId);
  const charName = CHARACTER_MAP[claimData.cardId]?.name || claimData.cardId;

  room.discardPile.push({
    charId: claimData.cardId,
    playedBy: claimData.playerName,
    movieName: claimData.movieName,
    verified: Boolean(claimData.dbMatch)
  });
  room.pendingClaim = null;

  addLog(room, `Accepted! ${claimData.playerName} matched ${charName} via "${claimData.movieName}"`);

  if (player && player.hand.length === 0) {
    room.status = 'finished';
    room.winner = { id: player.id, name: player.name };
    player.score += 1;
    resetTurnDeadline(room);
    addLog(room, `🏆 ${player.name} emptied their hand and won Round ${room.round}!`);
    return { ok: true, won: true };
  }

  room.currentTurnIndex = (room.currentTurnIndex + 1) % room.players.length;
  resetTurnDeadline(room);
  return { ok: true };
}

export function voteClaimAction(room, voterId, decision) {
  if (!room.pendingClaim) return { error: 'No pending claim' };
  const claim = room.pendingClaim;
  if (voterId === claim.playerId) return { error: 'You cannot vote on your own play' };

  const voter = room.players.find((p) => p.id === voterId);
  if (!voter) return { error: 'Player not found' };

  if (decision === 'challenge') {
    // Check if our TFI database proves the claim is 100% real!
    if (claim.dbMatch) {
      addLog(
        room,
        `${voter.name} challenged, but TFI DB verified "${claim.dbMovieTitle}"! Play stands!`
      );
      return finalizeClaimAccept(room, claim);
    }

    // Challenge succeeds: player takes card back + draws 1 penalty card!
    const claimant = room.players.find((p) => p.id === claim.playerId);
    if (claimant) {
      claimant.hand.push(claim.cardId);
      const penalty = drawOneCard(room);
      if (penalty) claimant.hand.push(penalty);
    }
    room.pendingClaim = null;
    addLog(
      room,
      `❌ ${voter.name} challenged ${claim.playerName}'s "${claim.movieName}"! Card returned + 1 penalty card drawn.`
    );
    room.currentTurnIndex = (room.currentTurnIndex + 1) % room.players.length;
    resetTurnDeadline(room);
    return { ok: true, challenged: true };
  }

  if (decision === 'accept') {
    claim.votes[voterId] = 'accept';
    const otherHumans = room.players.filter((p) => !p.isBot && p.id !== claim.playerId);
    const allAccepted = otherHumans.every((p) => claim.votes[p.id] === 'accept');
    if (allAccepted) {
      return finalizeClaimAccept(room, claim);
    }
    return { ok: true, waiting: true };
  }

  return { error: 'Invalid vote' };
}

export function runBotTurn(room) {
  if (room.status !== 'playing' || room.pendingClaim) return null;
  const current = room.players[room.currentTurnIndex];
  if (!current || !current.isBot) return null;

  const topCard = room.discardPile[room.discardPile.length - 1];
  for (const cardId of current.hand) {
    const matches = findSharedMovies(topCard.charId, cardId);
    if (matches.length > 0) {
      const chosen = matches[Math.floor(Math.random() * matches.length)];
      return playCardAction(room, current.id, cardId, chosen.title);
    }
  }

  return drawCardAction(room, current.id);
}

export function sanitizeRoomForPlayer(room, viewerId) {
  const topCard = room.discardPile[room.discardPile.length - 1] || null;
  return {
    code: room.code,
    hostId: room.hostId,
    status: room.status,
    round: room.round,
    settings: room.settings,
    deckCount: room.deck.length,
    topCard,
    discardCount: room.discardPile.length,
    currentTurnPlayerId: room.players[room.currentTurnIndex]?.id || null,
    turnDeadline: room.turnDeadline || null,
    turnRemainingMs: room.turnDeadline ? Math.max(0, room.turnDeadline - Date.now()) : null,
    pendingClaim: room.pendingClaim,
    winner: room.winner,
    lastAction: room.lastAction,
    logs: room.logs,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      isBot: p.isBot,
      avatarColor: p.avatarColor,
      handCount: p.hand.length,
      hand: p.id === viewerId ? p.hand : undefined,
      score: p.score,
      connected: p.connected
    }))
  };
}
