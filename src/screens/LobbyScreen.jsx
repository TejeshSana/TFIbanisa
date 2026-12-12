import React from 'react';
import { Bot, Check, Layers, LogOut, Play, Share2, Trash2, Users, WifiOff } from 'lucide-react';
import { HAND_SIZES, MAX_PLAYERS } from '../../shared/modes.js';
import DifficultyPicker from '../components/DifficultyPicker.jsx';
import BrandLockup from '../components/BrandLockup.jsx';

export default function LobbyScreen({ room, myId, isHost, copied, onInvite, onLeave, onShowRoster, emitAction }) {
  const s = room.settings;
  const update = (patch) => emitAction('room:updateSettings', patch);

  return (
    <div className="app-shell">
      <div className="cinema-bg" />
      <header className="top-nav">
        <BrandLockup sub={`ROOM ${room.code}`} />
        <div className="nav-actions">
          <button type="button" className="ghost-btn" onClick={onShowRoster}>
            <Layers size={16} />
            <span className="hide-xs">Deck</span>
          </button>
          <button type="button" className="ghost-btn" onClick={onLeave}>
            <LogOut size={16} />
            <span className="hide-xs">Leave</span>
          </button>
        </div>
      </header>

      <main className="lobby-main">
        <div className="glass-panel lobby-box">
          <div className="lobby-top">
            <div>
              <div className="eyebrow">TABLE CODE</div>
              <div className="room-code-big" aria-label={`Room code ${room.code.split('').join(' ')}`}>
                {room.code}
              </div>
            </div>
            <button type="button" className="gold-outline-btn" onClick={onInvite}>
              {copied ? <Check size={16} /> : <Share2 size={16} />}
              <span>{copied ? 'Invite link copied!' : 'Invite friends'}</span>
            </button>
          </div>

          <div className="lobby-grid">
            <section>
              <div className="section-head">
                <h3>
                  <Users size={16} /> Players ({room.players.length}/{MAX_PLAYERS})
                </h3>
                {isHost && room.players.length < MAX_PLAYERS && (
                  <button type="button" className="small-btn" onClick={() => emitAction('room:addBot')}>
                    <Bot size={14} /> Add AI bot
                  </button>
                )}
              </div>

              <ul className="player-list">
                {room.players.map((p) => (
                  <li key={p.id} className={`player-row ${p.connected ? '' : 'offline'}`}>
                    <div className="player-avatar" style={{ background: p.avatarColor }}>
                      {p.isBot ? <Bot size={16} /> : p.name[0]?.toUpperCase()}
                    </div>
                    <div className="player-meta">
                      <div className="player-name">
                        {p.name}
                        {p.id === myId && <span className="you-tag">YOU</span>}
                        {p.id === room.hostId && <span className="host-tag">HOST</span>}
                        {p.isBot && <span className="bot-tag">AI</span>}
                        {!p.connected && (
                          <span className="offline-tag">
                            <WifiOff size={11} /> reconnecting
                          </span>
                        )}
                      </div>
                    </div>
                    {isHost && p.id !== myId && (
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => emitAction('room:removePlayer', { targetId: p.id })}
                        aria-label={`Remove ${p.name}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <div className="section-head">
                <h3>Game mode</h3>
                {!isHost && <span className="setting-hint">Host picks</span>}
              </div>

              <DifficultyPicker
                value={s.difficulty}
                disabled={!isHost}
                onChange={(difficulty) => update({ difficulty })}
              />

              <div className="setting-group">
                <label>Cards dealt per player</label>
                <div className="segmented">
                  {HAND_SIZES.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      disabled={!isHost}
                      className={s.handSize === sz ? 'active' : ''}
                      onClick={() => update({ handSize: sz })}
                    >
                      {sz} {sz === 4 ? '· Quick' : sz === 6 ? '· Standard' : '· Long'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="setting-group">
                <label>Verification</label>
                <div className="segmented">
                  <button
                    type="button"
                    disabled={!isHost}
                    className={s.verificationMode === 'classic' ? 'active' : ''}
                    onClick={() => update({ verificationMode: 'classic' })}
                  >
                    Table vote
                  </button>
                  <button
                    type="button"
                    disabled={!isHost}
                    className={s.verificationMode === 'verified' ? 'active' : ''}
                    onClick={() => update({ verificationMode: 'verified' })}
                  >
                    TFI DB labels
                  </button>
                </div>
                <p className="setting-hint">
                  {s.verificationMode === 'classic'
                    ? 'Name any film and let the table Accept or Challenge. Real DB matches overrule challenges.'
                    : 'Every play is labelled Verified / Not in DB. Players still Accept or Challenge.'}
                </p>
              </div>

              {isHost ? (
                <button
                  type="button"
                  className="primary-btn full-width"
                  disabled={room.players.length < 2}
                  onClick={() => emitAction('game:start')}
                >
                  <Play size={18} />
                  <span>{room.players.length < 2 ? 'Need 2+ players (add a bot)' : 'Deal cards & start'}</span>
                </button>
              ) : (
                <div className="waiting-host">Waiting for the host to deal…</div>
              )}
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
