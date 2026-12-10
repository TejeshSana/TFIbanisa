import React, { useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import {
  Bot,
  Check,
  Copy,
  Crown,
  Film,
  HelpCircle,
  Layers,
  LogOut,
  Play,
  Plus,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  Users,
  Volume2,
  VolumeX
} from 'lucide-react';
import { CHARACTERS, CHARACTER_MAP, MOVIES, findSharedMovies } from '../shared/tfiData.js';
import TfiCard, { TfiCardBack } from './components/TfiCard.jsx';
import OpponentSeat from './components/OpponentSeat.jsx';
import RosterModal from './components/RosterModal.jsx';
import HowToPlayModal from './components/HowToPlayModal.jsx';
import {
  playAcceptChime,
  playCardSlap,
  playChallengeBuzzer,
  playDrawSound,
  playWinFanfare,
  setSoundMuted
} from './utils/sound.js';

export default function App() {
  const socketRef = useRef(null);
  const prevStateRef = useRef(null);

  const [connected, setConnected] = useState(false);
  const [myId, setMyId] = useState(null);
  const [room, setRoom] = useState(null);

  const [playerName, setPlayerName] = useState('');
  const [joinCode, setJoinCode] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '').toUpperCase();
  });

  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showRoster, setShowRoster] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showHints, setShowHints] = useState(true);

  const [selectedCardId, setSelectedCardId] = useState(null);
  const [movieInput, setMovieInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const serverUrl = import.meta.env.VITE_SERVER_URL || undefined;
    const socket = io(serverUrl);
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      setMyId(socket.id);
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('room:state', (nextRoom) => {
      const prev = prevStateRef.current;
      if (prev) {
        if (nextRoom.winner && !prev.winner) playWinFanfare();
        else if (nextRoom.pendingClaim && !prev.pendingClaim) playCardSlap();
        else if (nextRoom.discardCount > prev.discardCount) playAcceptChime();
        else if (prev.pendingClaim && !nextRoom.pendingClaim && nextRoom.discardCount === prev.discardCount) {
          playChallengeBuzzer();
        }
      }
      prevStateRef.current = nextRoom;
      setRoom(nextRoom);
      setErrorMsg('');
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const me = useMemo(
    () => room?.players?.find((p) => p.id === myId) || null,
    [room, myId]
  );

  const isHost = room?.hostId === myId;
  const isMyTurn = room?.status === 'playing' && room?.currentTurnPlayerId === myId && !room?.pendingClaim;
  const topCardId = room?.topCard?.charId || null;

  const [secondsLeft, setSecondsLeft] = useState(null);

  useEffect(() => {
    if (room?.turnRemainingMs == null || room?.status !== 'playing' || room?.pendingClaim) {
      setSecondsLeft(null);
      return;
    }
    const localDeadline = Date.now() + room.turnRemainingMs;
    const update = () => {
      const rem = Math.max(0, Math.ceil((localDeadline - Date.now()) / 1000));
      setSecondsLeft(rem);
    };
    update();
    const id = setInterval(update, 250);
    return () => clearInterval(id);
  }, [room?.turnRemainingMs, room?.turnDeadline, room?.currentTurnPlayerId, room?.status, room?.pendingClaim]);

  // Clear selection if turn changes or card no longer in hand
  useEffect(() => {
    if (!isMyTurn || !me?.hand?.includes(selectedCardId)) {
      setSelectedCardId(null);
      setMovieInput('');
    }
  }, [isMyTurn, me?.hand, selectedCardId]);

  const sharedSuggestions = useMemo(() => {
    if (!topCardId || !selectedCardId) return [];
    return findSharedMovies(topCardId, selectedCardId);
  }, [topCardId, selectedCardId]);

  const movieAutocomplete = useMemo(() => {
    const q = movieInput.trim().toLowerCase();
    if (q.length < 2) return [];
    return MOVIES.filter((m) => m.title.toLowerCase().includes(q)).slice(0, 5);
  }, [movieInput]);

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
  }

  function handleCreateRoom(e) {
    e?.preventDefault();
    if (!playerName.trim()) {
      setErrorMsg('Enter your name to open a table');
      return;
    }
    socketRef.current.emit('room:create', { name: playerName.trim() }, (res) => {
      if (res?.error) setErrorMsg(res.error);
    });
  }

  function handleQuickSolo() {
    const name = playerName.trim() || 'TFI Fan';
    setPlayerName(name);
    socketRef.current.emit('room:create', { name }, (res) => {
      if (res?.error) return setErrorMsg(res.error);
      socketRef.current.emit('room:addBot', {}, () => {
        socketRef.current.emit('room:addBot', {}, () => {
          socketRef.current.emit('game:start', {});
        });
      });
    });
  }

  function handleJoinRoom(e) {
    e.preventDefault();
    if (!playerName.trim()) return setErrorMsg('Enter your name first');
    if (!joinCode.trim()) return setErrorMsg('Enter a 5-letter room code');
    socketRef.current.emit(
      'room:join',
      { code: joinCode.trim().toUpperCase(), name: playerName.trim() },
      (res) => {
        if (res?.error) setErrorMsg(res.error);
      }
    );
  }

  function handleCopyInvite() {
    if (!room) return;
    const url = `${window.location.origin}/?room=${room.code}`;
    navigator.clipboard?.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handlePlayCard(e) {
    e.preventDefault();
    if (isSubmitting || !selectedCardId) return;
    if (!movieInput.trim()) {
      setErrorMsg('Type the Telugu movie name first!');
      return;
    }
    setIsSubmitting(true);
    setErrorMsg('');
    const safety = setTimeout(() => setIsSubmitting(false), 6000);
    socketRef.current.emit(
      'game:playCard',
      { cardId: selectedCardId, movieName: movieInput.trim() },
      (res) => {
        clearTimeout(safety);
        setIsSubmitting(false);
        if (res?.error) setErrorMsg(res.error);
        else {
          playCardSlap();
          setSelectedCardId(null);
          setMovieInput('');
        }
      }
    );
  }

  function handleDrawCard() {
    if (!isMyTurn) return;
    socketRef.current.emit('game:drawCard', {}, (res) => {
      if (res?.error) setErrorMsg(res.error);
      else playDrawSound();
    });
  }

  function handleVote(decision) {
    socketRef.current.emit('game:voteClaim', { decision }, (res) => {
      if (res?.error) setErrorMsg(res.error);
    });
  }

  function handleLeave() {
    window.location.href = window.location.origin;
  }

  // ==================== HOME SCREEN ====================
  if (!room) {
    return (
      <div className="app-shell">
        <div className="cinema-bg" />
        <header className="top-nav">
          <div className="brand-lockup">
            <span className="brand-star">★</span>
            <div>
              <div className="brand-title">TFI BANISA</div>
              <div className="brand-sub">ONLINE EDITION</div>
            </div>
          </div>
          <div className="nav-actions">
            <button type="button" className="ghost-btn" onClick={() => setShowRoster(true)}>
              <Layers size={16} />
              <span>{CHARACTERS.length} Cards</span>
            </button>
            <button type="button" className="ghost-btn" onClick={() => setShowRules(true)}>
              <HelpCircle size={16} />
              <span>Rules</span>
            </button>
          </div>
        </header>

        <main className="hero-container">
          <div className="hero-left">
            <div className="marquee-pill">
              <Sparkles size={14} />
              <span>{CHARACTERS.length} TFI LEGENDS · {MOVIES.length}+ VERIFIED FILMS · REAL-TIME MULTIPLAYER</span>
            </div>
            <h1 className="hero-heading">
              MATCH A CO-STAR.
              <br />
              <span className="gold-text">NAME THE FILM.</span>
              <br />
              RULE THE TABLE.
            </h1>
            <p className="hero-copy">
              The ultimate Telugu cinema party card game — rebuilt for online play with 84+ heroes, heroines,
              comedians, directors, music maestros &amp; villains, AI bots for solo practice, and a live TFI
              filmography verifier.
            </p>

            <div className="hero-showcase">
              {['mahesh-babu', 'ss-rajamouli', 'brahmi', 'samantha', 'prabhas'].map((id, i) => (
                <div key={id} className="showcase-card" style={{ '--rot': `${(i - 2) * 5}deg` }}>
                  <TfiCard charId={id} size="sm" />
                </div>
              ))}
            </div>
          </div>

          <div className="hero-right">
            <div className="glass-panel lobby-card">
              <div className="connection-dot-row">
                <span className={`status-dot ${connected ? 'online' : ''}`} />
                <span>{connected ? 'Server Live' : 'Connecting...'}</span>
              </div>

              <label className="field-label">Your Stage Name</label>
              <input
                type="text"
                className="text-input"
                placeholder="e.g. Pokiri Pandu"
                maxLength={20}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
              />

              {errorMsg && <div className="error-banner">{errorMsg}</div>}

              <div className="action-stack">
                <button type="button" className="primary-btn" onClick={handleCreateRoom}>
                  <Plus size={18} />
                  <span>Open a New Table</span>
                </button>
                <button type="button" className="gold-outline-btn" onClick={handleQuickSolo}>
                  <Bot size={18} />
                  <span>Quick Solo vs AI Bots</span>
                </button>
              </div>

              <div className="divider">
                <span>OR JOIN A FRIEND</span>
              </div>

              <form onSubmit={handleJoinRoom} className="join-row">
                <input
                  type="text"
                  className="text-input code-input"
                  placeholder="ROOM CODE"
                  maxLength={6}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                />
                <button type="submit" className="secondary-btn">
                  Join →
                </button>
              </form>
            </div>
          </div>
        </main>

        {showRoster && <RosterModal onClose={() => setShowRoster(false)} />}
        {showRules && <HowToPlayModal onClose={() => setShowRules(false)} />}
      </div>
    );
  }

  // ==================== LOBBY SCREEN ====================
  if (room.status === 'lobby') {
    return (
      <div className="app-shell">
        <div className="cinema-bg" />
        <header className="top-nav">
          <div className="brand-lockup">
            <span className="brand-star">★</span>
            <div>
              <div className="brand-title">TFI BANISA</div>
              <div className="brand-sub">ROOM {room.code}</div>
            </div>
          </div>
          <div className="nav-actions">
            <button type="button" className="ghost-btn" onClick={() => setShowRoster(true)}>
              <Layers size={16} />
              <span>Deck ({CHARACTERS.length})</span>
            </button>
            <button type="button" className="ghost-btn" onClick={handleLeave}>
              <LogOut size={16} />
              <span>Leave</span>
            </button>
          </div>
        </header>

        <main className="lobby-main">
          <div className="glass-panel lobby-box">
            <div className="lobby-top">
              <div>
                <div className="eyebrow">TABLE CODE</div>
                <div className="room-code-big">{room.code}</div>
              </div>
              <button type="button" className="gold-outline-btn" onClick={handleCopyInvite}>
                {copied ? <Check size={16} /> : <Copy size={16} />}
                <span>{copied ? 'Invite Link Copied!' : 'Copy Invite Link'}</span>
              </button>
            </div>

            {errorMsg && <div className="error-banner">{errorMsg}</div>}

            <div className="lobby-grid">
              <section>
                <div className="section-head">
                  <h3>
                    <Users size={16} /> Players ({room.players.length}/8)
                  </h3>
                  {isHost && room.players.length < 8 && (
                    <button
                      type="button"
                      className="small-btn"
                      onClick={() => socketRef.current.emit('room:addBot')}
                    >
                      <Bot size={14} /> + Add AI Bot
                    </button>
                  )}
                </div>

                <div className="player-list">
                  {room.players.map((p) => (
                    <div key={p.id} className="player-row">
                      <div className="player-avatar" style={{ background: p.avatarColor }}>
                        {p.isBot ? <Bot size={16} /> : p.name[0]?.toUpperCase()}
                      </div>
                      <div className="player-meta">
                        <div className="player-name">
                          {p.name}
                          {p.id === room.hostId && <span className="host-tag">HOST</span>}
                          {p.isBot && <span className="bot-tag">AI</span>}
                        </div>
                      </div>
                      {isHost && p.id !== myId && (
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() =>
                            socketRef.current.emit('room:removePlayer', { targetId: p.id })
                          }
                          title="Remove"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              <section>
                <div className="section-head">
                  <h3>Table Settings</h3>
                </div>

                <div className="setting-group">
                  <label>Cards Dealt Per Player</label>
                  <div className="segmented">
                    {[4, 6, 8].map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        disabled={!isHost}
                        className={room.settings.handSize === sz ? 'active' : ''}
                        onClick={() =>
                          socketRef.current.emit('room:updateSettings', { handSize: sz })
                        }
                      >
                        {sz} Cards {sz === 4 ? '(Quick)' : sz === 6 ? '(Standard)' : '(Pro)'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="setting-group">
                  <label>Verification Mode</label>
                  <div className="segmented">
                    <button
                      type="button"
                      disabled={!isHost}
                      className={room.settings.verificationMode === 'classic' ? 'active' : ''}
                      onClick={() =>
                        socketRef.current.emit('room:updateSettings', {
                          verificationMode: 'classic'
                        })
                      }
                    >
                      Classic (Table Vote)
                    </button>
                    <button
                      type="button"
                      disabled={!isHost}
                      className={room.settings.verificationMode === 'verified' ? 'active' : ''}
                      onClick={() =>
                        socketRef.current.emit('room:updateSettings', {
                          verificationMode: 'verified'
                        })
                      }
                    >
                      TFI DB Verified
                    </button>
                  </div>
                  <p className="setting-hint">
                    {room.settings.verificationMode === 'classic'
                      ? 'Play any film and let the table Accept or Challenge! Real DB matches auto-win challenges.'
                      : 'TFI DB checks every play and labels it Verified or Unverified, while players can still Accept or Challenge.'}
                  </p>
                </div>

                {isHost ? (
                  <button
                    type="button"
                    className="primary-btn full-width"
                    onClick={() =>
                      socketRef.current.emit('game:start', {}, (res) => {
                        if (res?.error) setErrorMsg(res.error);
                      })
                    }
                  >
                    <Play size={18} />
                    <span>Deal Cards &amp; Start Game</span>
                  </button>
                ) : (
                  <div className="waiting-host">Waiting for host to deal the cards...</div>
                )}
              </section>
            </div>
          </div>
        </main>

        {showRoster && <RosterModal onClose={() => setShowRoster(false)} />}
      </div>
    );
  }

  // ==================== ACTIVE GAME TABLE ====================
  const activePlayer = room.players.find((p) => p.id === room.currentTurnPlayerId);
  const pending = room.pendingClaim;
  const iAlreadyVoted = pending?.votes?.[myId] === 'accept';

  // Arrange opponents clockwise around the table (left, top, right)
  const myIndex = room.players.findIndex((p) => p.id === myId);
  const orderedOpponents =
    myIndex >= 0
      ? [
          ...room.players.slice(myIndex + 1),
          ...room.players.slice(0, myIndex)
        ]
      : room.players;

  const leftSeats = [];
  const topSeats = [];
  const rightSeats = [];
  if (orderedOpponents.length === 1) {
    topSeats.push(orderedOpponents[0]);
  } else if (orderedOpponents.length === 2) {
    leftSeats.push(orderedOpponents[0]);
    rightSeats.push(orderedOpponents[1]);
  } else {
    orderedOpponents.forEach((p, idx) => {
      if (idx === 0 || (orderedOpponents.length >= 5 && idx === 1)) leftSeats.push(p);
      else if (idx === orderedOpponents.length - 1 || (orderedOpponents.length >= 6 && idx === orderedOpponents.length - 2)) rightSeats.push(p);
      else topSeats.push(p);
    });
  }

  return (
    <div className="app-shell table-shell">
      <div className="cinema-bg" />

      <header className="top-nav compact">
        <div className="brand-lockup">
          <span className="brand-star">★</span>
          <div>
            <div className="brand-title">TFI BANISA</div>
            <div className="brand-sub">
              ROOM {room.code} · ROUND {room.round}
            </div>
          </div>
        </div>

        <div className="turn-pill">
          {room.winner ? (
            <span>🏆 {room.winner.name} Wins!</span>
          ) : pending ? (
            <span>⚖️ Dispute / Vote on {pending.playerName}&apos;s play</span>
          ) : isMyTurn ? (
            <span className="your-turn-glow">★ YOUR TURN — Match {CHARACTER_MAP[topCardId]?.name}</span>
          ) : (
            <span>Waiting on {activePlayer?.name}...</span>
          )}
          {secondsLeft !== null && (
            <span className={`timer-badge ${secondsLeft <= 10 ? 'urgent' : ''}`}>
              ⏱ {secondsLeft}s
            </span>
          )}
        </div>

        <div className="nav-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setShowHints((v) => !v)}
            title={showHints ? 'Hide DB Match Hints' : 'Show DB Match Hints'}
          >
            <Sparkles size={17} color={showHints ? '#f5c542' : undefined} />
          </button>
          <button type="button" className="icon-btn" onClick={toggleMute} title="Toggle Sound">
            {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
          <button type="button" className="icon-btn" onClick={() => setShowRoster(true)} title="Deck">
            <Layers size={17} />
          </button>
          <button type="button" className="icon-btn" onClick={() => setShowRules(true)} title="Rules">
            <HelpCircle size={17} />
          </button>
          <button type="button" className="icon-btn" onClick={handleLeave} title="Leave">
            <LogOut size={17} />
          </button>
        </div>
      </header>

      <div className="table-layout">
        <div className="table-main">
          {/* OPPONENTS STRIP */}
          <div className="opponents-strip">
            {room.players.map((p) => {
              const isTurn = p.id === room.currentTurnPlayerId && room.status === 'playing';
              return (
                <div
                  key={p.id}
                  className={`seat-pill ${isTurn ? 'active-turn' : ''} ${
                    p.id === myId ? 'is-me' : ''
                  }`}
                >
                  <div className="seat-avatar" style={{ background: p.avatarColor }}>
                    {p.isBot ? <Bot size={14} /> : p.name[0]?.toUpperCase()}
                  </div>
                  <div className="seat-info">
                    <div className="seat-name">
                      {p.name} {p.id === myId ? '(You)' : ''}
                    </div>
                    <div className="seat-stats">
                      <span>{p.handCount} cards</span>
                      {p.score > 0 && <span>· 🏆 {p.score}</span>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {errorMsg && <div className="error-banner floating-err">{errorMsg}</div>}

          {/* CENTER FELT ARENA */}
          <div className="center-felt">
            {topSeats.length > 0 && (
              <div className="felt-top-seats">
                {topSeats.map((p) => (
                  <OpponentSeat
                    key={p.id}
                    player={p}
                    isTurn={p.id === room.currentTurnPlayerId && room.status === 'playing'}
                    secondsLeft={secondsLeft}
                  />
                ))}
              </div>
            )}

            <div className="felt-middle-row">
              {leftSeats.length > 0 && (
                <div className="felt-side-seats felt-left">
                  {leftSeats.map((p) => (
                    <OpponentSeat
                      key={p.id}
                      player={p}
                      isTurn={p.id === room.currentTurnPlayerId && room.status === 'playing'}
                      secondsLeft={secondsLeft}
                    />
                  ))}
                </div>
              )}

              <div className="felt-center-core">
                {secondsLeft !== null && (
                  <div className={`felt-timer-row ${isMyTurn ? 'my-turn' : ''}`}>
                    <span>{isMyTurn ? 'Your Turn' : `${activePlayer?.name}'s Turn`}</span>
                    <span className={`timer-badge ${secondsLeft <= 10 ? 'urgent' : ''}`}>
                      ⏱ {secondsLeft}s
                    </span>
                  </div>
                )}
                <div className="pile-group">
                  <div className="pile-slot">
                    <div className="pile-label">DRAW PILE</div>
                    <TfiCardBack
                      size="md"
                      badgeText={`${room.deckCount} left`}
                      onClick={isMyTurn ? handleDrawCard : undefined}
                    />
                    {isMyTurn && (
                      <button type="button" className="draw-cta" onClick={handleDrawCard}>
                        No Match? Draw
                      </button>
                    )}
                  </div>

                  <div className="pile-slot">
                    <div className="pile-label">CENTER CARD</div>
                    {topCardId && (
                      <TfiCard
                        charId={topCardId}
                        size="lg"
                        subLabel={
                          room.topCard?.movieName
                            ? `via "${room.topCard.movieName}"`
                            : undefined
                        }
                      />
                    )}
                  </div>
                </div>
              </div>

              {rightSeats.length > 0 && (
                <div className="felt-side-seats felt-right">
                  {rightSeats.map((p) => (
                    <OpponentSeat
                      key={p.id}
                      player={p}
                      isTurn={p.id === room.currentTurnPlayerId && room.status === 'playing'}
                      secondsLeft={secondsLeft}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* PENDING CLAIM MODAL / BANNER */}
            {pending && (
              <div className="claim-banner">
                <div className="claim-card-preview">
                  <TfiCard charId={pending.cardId} size="sm" />
                </div>
                <div className="claim-body">
                  <div className="claim-title">
                    <strong>{pending.playerName}</strong> played{' '}
                    <span>{CHARACTER_MAP[pending.cardId]?.name}</span>
                  </div>
                  <div className="claim-movie">
                    <Film size={16} />
                    <span>&ldquo;{pending.movieName}&rdquo;</span>
                  </div>
                  {room.settings.verificationMode === 'verified' && (
                    <div className={`db-status-badge ${pending.dbMatch ? 'verified' : 'unverified'}`}>
                      {pending.dbMatch
                        ? '✓ Verified in TFI DB'
                        : '⚠ Not in TFI DB — Players Decide'}
                    </div>
                  )}
                  {pending.playerId === myId ? (
                    <div className="claim-waiting">Waiting for table to Accept or Challenge...</div>
                  ) : iAlreadyVoted ? (
                    <div className="claim-waiting">You accepted. Waiting on others...</div>
                  ) : (
                    <div className="claim-actions">
                      <button
                        type="button"
                        className="accept-btn"
                        onClick={() => handleVote('accept')}
                      >
                        <Check size={16} /> Accept
                      </button>
                      <button
                        type="button"
                        className="challenge-btn"
                        onClick={() => handleVote('challenge')}
                      >
                        <ShieldAlert size={16} /> Challenge!
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* PLAY ACTION BAR (WHEN CARD SELECTED) */}
          {selectedCardId && isMyTurn && (
            <form className="play-bar" onSubmit={handlePlayCard}>
              <div className="play-bar-pair">
                <span>Matching</span>
                <strong>{CHARACTER_MAP[topCardId]?.name}</strong>
                <span>+</span>
                <strong>{CHARACTER_MAP[selectedCardId]?.name}</strong>
              </div>

              <div className="play-input-wrap">
                <input
                  type="text"
                  className="text-input"
                  placeholder="Type the Telugu movie they share..."
                  value={movieInput}
                  onChange={(e) => setMovieInput(e.target.value)}
                  autoFocus
                />
                {movieAutocomplete.length > 0 && (
                  <div className="autocomplete-pop">
                    {movieAutocomplete.map((m) => (
                      <button
                        key={m.title}
                        type="button"
                        onClick={() => setMovieInput(m.title)}
                      >
                        {m.title} ({m.year})
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {showHints && sharedSuggestions.length > 0 && (
                <div className="hint-chips">
                  <span>Hint:</span>
                  {sharedSuggestions.slice(0, 3).map((m) => (
                    <button
                      key={m.title}
                      type="button"
                      className="hint-chip"
                      onClick={() => setMovieInput(m.title)}
                    >
                      {m.title}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="submit"
                className="primary-btn slap-btn"
                disabled={isSubmitting || !movieInput.trim()}
              >
                <Send size={16} />
                <span>{isSubmitting ? 'Slapping...' : 'Slap Card!'}</span>
              </button>
            </form>
          )}

          {/* PLAYER HAND */}
          <div className="hand-dock">
            <div className="hand-header">
              <span>YOUR HAND ({me?.hand?.length || 0} CARDS)</span>
              {isMyTurn && <span className="hand-tip">Select a card to name a shared movie</span>}
            </div>
            <div className="hand-scroll">
              {(me?.hand || []).map((cardId) => {
                const hasDbMatch =
                  showHints && topCardId && findSharedMovies(topCardId, cardId).length > 0;
                return (
                  <TfiCard
                    key={cardId}
                    charId={cardId}
                    size="md"
                    selected={selectedCardId === cardId}
                    highlightMatch={hasDbMatch && isMyTurn}
                    disabled={!isMyTurn}
                    onClick={() =>
                      setSelectedCardId((prev) => (prev === cardId ? null : cardId))
                    }
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* LIVE TABLE LOG SIDEBAR */}
        <aside className="table-logs">
          <div className="logs-head">Table Feed</div>
          <div className="logs-list">
            {(room.logs || []).map((log, i) => (
              <div key={log.id || i} className="log-entry">
                <span className="log-time">{log.time}</span>
                <span className="log-text">{log.text}</span>
              </div>
            ))}
          </div>
        </aside>
      </div>

      {/* VICTORY OVERLAY */}
      {room.status === 'finished' && room.winner && (
        <div className="modal-backdrop">
          <div className="modal-panel victory-panel">
            <div className="victory-crown">
              <Crown size={44} />
            </div>
            <h2>{room.winner.name} Wins Round {room.round}!</h2>
            <p className="modal-subtitle">
              True TFI Banisa! Emptied their hand first.
            </p>
            <div className="victory-scores">
              {room.players.map((p) => (
                <div key={p.id} className="score-row">
                  <span>{p.name}</span>
                  <strong>{p.score} pts</strong>
                </div>
              ))}
            </div>
            {isHost ? (
              <button
                type="button"
                className="primary-btn full-width"
                onClick={() => socketRef.current.emit('game:nextRound')}
              >
                <RotateCcw size={18} />
                <span>Deal Round {room.round + 1}</span>
              </button>
            ) : (
              <div className="waiting-host">Waiting for host to deal next round...</div>
            )}
          </div>
        </div>
      )}

      {showRoster && <RosterModal onClose={() => setShowRoster(false)} />}
      {showRules && <HowToPlayModal onClose={() => setShowRules(false)} />}
    </div>
  );
}
