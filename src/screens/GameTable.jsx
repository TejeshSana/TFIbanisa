import React, { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  Check,
  Crown,
  Film,
  HelpCircle,
  Layers,
  LogOut,
  MessageSquareText,
  RotateCcw,
  Send,
  Settings2,
  ShieldAlert,
  Sparkles,
  Volume2,
  VolumeX,
  WifiOff,
  X
} from 'lucide-react';
import { CHARACTER_MAP, MOVIES, findSharedMovies } from '../../shared/tfiData.js';
import { getDifficulty } from '../../shared/modes.js';
import TfiCard, { TfiCardBack } from '../components/TfiCard.jsx';
import OpponentSeat from '../components/OpponentSeat.jsx';
import BrandLockup from '../components/BrandLockup.jsx';
import { playCardSlap, playDrawSound } from '../utils/sound.js';

function useCountdown(remainingMs, deps) {
  const [secs, setSecs] = useState(null);
  useEffect(() => {
    if (remainingMs == null) {
      setSecs(null);
      return undefined;
    }
    const end = Date.now() + remainingMs;
    const tick = () => setSecs(Math.max(0, Math.ceil((end - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return secs;
}

const prefersFinePointer = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches;

function seatLayout(players, myId) {
  const myIndex = players.findIndex((p) => p.id === myId);
  const opp = myIndex >= 0 ? [...players.slice(myIndex + 1), ...players.slice(0, myIndex)] : players;
  const left = [];
  const top = [];
  const right = [];
  if (opp.length === 1) top.push(opp[0]);
  else if (opp.length === 2) {
    left.push(opp[0]);
    right.push(opp[1]);
  } else {
    opp.forEach((p, i) => {
      if (i === 0 || (opp.length >= 5 && i === 1)) left.push(p);
      else if (i === opp.length - 1 || (opp.length >= 6 && i === opp.length - 2)) right.push(p);
      else top.push(p);
    });
  }
  return { left, top, right };
}

export default function GameTable({
  room,
  myId,
  isHost,
  muted,
  onToggleMute,
  onLeave,
  onShowRoster,
  onShowRules,
  emitAction,
  toast
}) {
  const [selectedCardId, setSelectedCardId] = useState(null);
  const [movieInput, setMovieInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [hintsOn, setHintsOn] = useState(true);
  const [logsOpen, setLogsOpen] = useState(false);
  const [votingOn, setVotingOn] = useState(null);

  const me = room.players.find((p) => p.id === myId) || null;
  const pending = room.pendingClaim;
  const isMyTurn = room.status === 'playing' && room.currentTurnPlayerId === myId && !pending;
  const topCardId = room.topCard?.charId || null;
  const activePlayer = room.players.find((p) => p.id === room.currentTurnPlayerId);
  const difficulty = getDifficulty(room.settings.difficulty);
  const showHints = hintsOn;

  const turnSecs = useCountdown(room.turnRemainingMs, [room.version, room.turnRemainingMs]);
  const claimSecs = useCountdown(room.claimRemainingMs, [room.version, room.claimRemainingMs]);

  useEffect(() => {
    if (!isMyTurn || !me?.hand?.includes(selectedCardId)) {
      setSelectedCardId(null);
      setMovieInput('');
    }
  }, [isMyTurn, me?.hand, selectedCardId]);

  const sharedSuggestions = useMemo(
    () => (topCardId && selectedCardId ? findSharedMovies(topCardId, selectedCardId) : []),
    [topCardId, selectedCardId]
  );

  const autocomplete = useMemo(() => {
    const q = movieInput.trim().toLowerCase();
    if (q.length < 2) return [];
    return MOVIES.filter((m) => m.title.toLowerCase().includes(q) && m.title.toLowerCase() !== q).slice(0, 5);
  }, [movieInput]);

  const matchable = useMemo(() => {
    if (!showHints || !topCardId || !me?.hand) return new Set();
    return new Set(me.hand.filter((id) => findSharedMovies(topCardId, id).length > 0));
  }, [showHints, topCardId, me?.hand]);

  async function playCard(e) {
    e.preventDefault();
    if (submitting || !selectedCardId) return;
    if (!movieInput.trim()) return toast('Type the Telugu movie name first!');
    setSubmitting(true);
    const res = await emitAction('game:playCard', { cardId: selectedCardId, movieName: movieInput.trim() });
    setSubmitting(false);
    if (!res.error) {
      playCardSlap();
      setSelectedCardId(null);
      setMovieInput('');
    }
  }

  async function vote(decision) {
    if (!pending || votingOn === pending.id) return;
    setVotingOn(pending.id);
    await emitAction('game:voteClaim', { decision, claimId: pending.id });
    setVotingOn(null);
  }

  async function drawCard() {
    if (!isMyTurn || submitting) return;
    setSubmitting(true);
    const res = await emitAction('game:drawCard');
    setSubmitting(false);
    if (!res.error) playDrawSound();
  }

  const { left, top, right } = seatLayout(room.players, myId);
  const seatProps = (p) => ({
    player: p,
    isTurn: p.id === room.currentTurnPlayerId && room.status === 'playing',
    secondsLeft: pending ? null : turnSecs
  });

  const waitingNames = (pending?.waitingOn || [])
    .map((id) => room.players.find((p) => p.id === id)?.name)
    .filter(Boolean);
  const iAccepted = pending?.acceptedBy?.includes(myId);

  let status;
  if (room.winner) status = <span>🏆 {room.winner.name} wins!</span>;
  else if (pending) status = <span>⚖️ Vote on {pending.playerName}&apos;s play</span>;
  else if (isMyTurn)
    status = <span className="your-turn-glow">★ Your turn — match {CHARACTER_MAP[topCardId]?.name}</span>;
  else status = <span>Waiting on {activePlayer?.name}…</span>;

  return (
    <div className={`app-shell table-shell ${isMyTurn ? 'my-turn' : ''} ${selectedCardId && isMyTurn ? 'composing' : ''}`}>
      <div className="cinema-bg" />

      <header className="top-nav compact">
        <BrandLockup sub={`${room.code} · R${room.round} · ${difficulty.emoji} ${difficulty.name.toUpperCase()}`} />

        <div className="turn-pill" aria-live="polite">
          {status}
          {!pending && turnSecs !== null && (
            <span className={`timer-badge ${turnSecs <= 10 ? 'urgent' : ''}`}>⏱ {turnSecs}s</span>
          )}
        </div>

        <div className="nav-actions">
          <button
            type="button"
            className={`icon-btn ${showHints ? 'on' : ''}`}
            onClick={() => setHintsOn((v) => !v)}
            aria-label={showHints ? 'Hide match hints' : 'Show match hints'}
            title={showHints ? 'Hide match hints' : 'Show match hints'}
          >
            <Sparkles size={17} />
          </button>
          <button type="button" className="icon-btn" onClick={onToggleMute} aria-label="Toggle sound">
            {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
          <button
            type="button"
            className="icon-btn logs-toggle"
            onClick={() => setLogsOpen(true)}
            aria-label="Table feed"
          >
            <MessageSquareText size={17} />
          </button>
          <button type="button" className="icon-btn hide-xs" onClick={onShowRoster} aria-label="Deck">
            <Layers size={17} />
          </button>
          <button type="button" className="icon-btn hide-xs" onClick={onShowRules} aria-label="Rules">
            <HelpCircle size={17} />
          </button>
          <button type="button" className="icon-btn" onClick={onLeave} aria-label="Leave table">
            <LogOut size={17} />
          </button>
        </div>
      </header>

      <div className="table-layout">
        <div className="table-main">
          <div className="opponents-strip" aria-label="Players">
            {room.players.map((p) => {
              const isTurn = p.id === room.currentTurnPlayerId && room.status === 'playing';
              return (
                <div
                  key={p.id}
                  className={`seat-pill ${isTurn ? 'active-turn' : ''} ${p.id === myId ? 'is-me' : ''} ${
                    p.connected ? '' : 'offline'
                  }`}
                >
                  <div className="seat-avatar" style={{ background: p.avatarColor }}>
                    {p.isBot ? <Bot size={13} /> : p.name[0]?.toUpperCase()}
                  </div>
                  <div className="seat-info">
                    <div className="seat-name">
                      {p.id === myId ? 'You' : p.name}
                      {!p.connected && <WifiOff size={10} className="offline-icon" />}
                    </div>
                    <div className="seat-stats">
                      {p.handCount} 🂠{p.score > 0 && ` · 🏆${p.score}`}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="center-felt">
            {top.length > 0 && <div className="felt-top-seats">{top.map((p) => <OpponentSeat key={p.id} {...seatProps(p)} />)}</div>}

            <div className="felt-middle-row">
              {left.length > 0 && (
                <div className="felt-side-seats felt-left">{left.map((p) => <OpponentSeat key={p.id} {...seatProps(p)} />)}</div>
              )}

              <div className="felt-center-core">
                <div className="pile-group">
                  <div className="pile-slot">
                    <div className="pile-label">DRAW</div>
                    <TfiCardBack
                      size="md"
                      badgeText={`${room.deckCount} left`}
                      onClick={isMyTurn ? drawCard : undefined}
                    />
                    {isMyTurn && (
                      <button type="button" className="draw-cta" onClick={drawCard} disabled={submitting}>
                        No match? Draw
                      </button>
                    )}
                  </div>

                  <div className="pile-slot">
                    <div className="pile-label">CENTER CARD</div>
                    {topCardId && (
                      <div className="center-card-anim" key={`${topCardId}-${room.discardCount}`}>
                        <TfiCard
                          charId={topCardId}
                          size="lg"
                          subLabel={room.topCard?.movieName ? `via "${room.topCard.movieName}"` : undefined}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {right.length > 0 && (
                <div className="felt-side-seats felt-right">{right.map((p) => <OpponentSeat key={p.id} {...seatProps(p)} />)}</div>
              )}
            </div>

            {pending && (
              <div className="claim-banner" role="alertdialog" aria-label="Claim to vote on">
                <div className="claim-card-preview">
                  <TfiCard charId={pending.cardId} size="sm" />
                </div>
                <div className="claim-body">
                  <div className="claim-title">
                    <strong>{pending.playerId === myId ? 'You' : pending.playerName}</strong> played{' '}
                    <span>{CHARACTER_MAP[pending.cardId]?.name}</span>
                    {claimSecs !== null && (
                      <span className={`timer-badge ${claimSecs <= 5 ? 'urgent' : ''}`}>{claimSecs}s</span>
                    )}
                  </div>
                  <div className="claim-movie">
                    <Film size={16} />
                    <span>&ldquo;{pending.movieName}&rdquo;</span>
                  </div>
                  {pending.dbMatch !== undefined && (
                    <div className={`db-status-badge ${pending.dbMatch ? 'verified' : 'unverified'}`}>
                      {pending.dbMatch ? '✓ Verified in TFI DB' : '⚠ Not in TFI DB — players decide'}
                    </div>
                  )}
                  {pending.playerId === myId ? (
                    <div className="claim-waiting">
                      Waiting on {waitingNames.join(', ') || 'the table'}… auto-accepts when the timer ends.
                    </div>
                  ) : iAccepted ? (
                    <div className="claim-waiting">You accepted. Waiting on {waitingNames.join(', ') || 'others'}…</div>
                  ) : (
                    <div className="claim-actions">
                      <button
                        type="button"
                        className="accept-btn"
                        disabled={votingOn === pending.id}
                        onClick={() => vote('accept')}
                      >
                        <Check size={16} /> Accept
                      </button>
                      <button
                        type="button"
                        className="challenge-btn"
                        disabled={votingOn === pending.id}
                        onClick={() => vote('challenge')}
                      >
                        <ShieldAlert size={16} /> Challenge!
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {selectedCardId && isMyTurn && (
            <form className="play-bar" onSubmit={playCard}>
              <div className="play-bar-pair">
                <strong>{CHARACTER_MAP[topCardId]?.name}</strong>
                <span>+</span>
                <strong>{CHARACTER_MAP[selectedCardId]?.name}</strong>
                <button
                  type="button"
                  className="icon-btn tiny"
                  aria-label="Cancel"
                  onClick={() => setSelectedCardId(null)}
                >
                  <X size={14} />
                </button>
              </div>

              <div className="play-input-wrap">
                <input
                  type="text"
                  className="text-input"
                  placeholder="Movie they share…"
                  value={movieInput}
                  maxLength={80}
                  enterKeyHint="send"
                  autoComplete="off"
                  onChange={(e) => setMovieInput(e.target.value)}
                  autoFocus={prefersFinePointer()}
                />
                {autocomplete.length > 0 && (
                  <div className="autocomplete-pop">
                    {autocomplete.map((m) => (
                      <button key={m.title} type="button" onClick={() => setMovieInput(m.title)}>
                        {m.title} <span>({m.year})</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {showHints && sharedSuggestions.length > 0 && (
                <div className="hint-chips">
                  <span>Hint:</span>
                  {sharedSuggestions.slice(0, 3).map((m) => (
                    <button key={m.title} type="button" className="hint-chip" onClick={() => setMovieInput(m.title)}>
                      {m.title}
                    </button>
                  ))}
                </div>
              )}

              <button type="submit" className="primary-btn slap-btn" disabled={submitting || !movieInput.trim()}>
                <Send size={16} />
                <span>{submitting ? 'Slapping…' : 'Slap card!'}</span>
              </button>
            </form>
          )}

          <div className="hand-dock">
            <div className="hand-header">
              <span>YOUR HAND · {me?.hand?.length || 0}</span>
              {isMyTurn && !selectedCardId && <span className="hand-tip">Tap a card that shares a film</span>}
            </div>
            <div className="hand-scroll">
              {(me?.hand || []).map((cardId) => (
                <TfiCard
                  key={cardId}
                  charId={cardId}
                  size="md"
                  selected={selectedCardId === cardId}
                  highlightMatch={isMyTurn && matchable.has(cardId)}
                  disabled={!isMyTurn}
                  onClick={() => setSelectedCardId((prev) => (prev === cardId ? null : cardId))}
                />
              ))}
            </div>
          </div>
        </div>

        {logsOpen && <div className="drawer-backdrop" onClick={() => setLogsOpen(false)} />}
        <aside className={`table-logs ${logsOpen ? 'open' : ''}`} aria-label="Table feed">
          <div className="logs-head">
            <span>Table feed</span>
            <button type="button" className="icon-btn tiny logs-close" onClick={() => setLogsOpen(false)} aria-label="Close feed">
              <X size={14} />
            </button>
          </div>
          <div className="logs-list">
            {(room.logs || []).map((log) => (
              <div key={log.id} className="log-entry">
                <span className="log-time">
                  {new Date(log.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
                <span className="log-text">{log.text}</span>
              </div>
            ))}
          </div>
        </aside>
      </div>

      {room.status === 'finished' && room.winner && (
        <div className="modal-backdrop">
          <div className="modal-panel victory-panel" role="dialog" aria-label="Round result">
            <div className="victory-crown">
              <Crown size={44} />
            </div>
            <h2>
              {room.winner.id === myId ? 'You win' : `${room.winner.name} wins`} round {room.round}!
            </h2>
            <p className="modal-subtitle">True TFI Banisa! Emptied their hand first.</p>
            <div className="victory-scores">
              {[...room.players]
                .sort((a, b) => b.score - a.score)
                .map((p) => (
                  <div key={p.id} className="score-row">
                    <span>
                      {p.name}
                      {p.id === myId ? ' (you)' : ''}
                    </span>
                    <strong>{p.score} pts</strong>
                  </div>
                ))}
            </div>
            {isHost ? (
              <div className="victory-actions">
                <button type="button" className="primary-btn" onClick={() => emitAction('game:nextRound')}>
                  <RotateCcw size={18} />
                  <span>Deal round {room.round + 1}</span>
                </button>
                <button type="button" className="gold-outline-btn" onClick={() => emitAction('game:toLobby')}>
                  <Settings2 size={18} />
                  <span>Change mode</span>
                </button>
              </div>
            ) : (
              <div className="waiting-host">Waiting for the host to deal the next round…</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
