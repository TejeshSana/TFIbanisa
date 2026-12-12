import React, { useState } from 'react';
import { Bot, HelpCircle, Layers, LogIn, Minus, Plus, Sparkles, Users } from 'lucide-react';
import { CHARACTERS, MOVIES } from '../../shared/tfiData.js';
import { DEFAULT_DIFFICULTY, HAND_SIZES } from '../../shared/modes.js';
import TfiCard from '../components/TfiCard.jsx';
import DifficultyPicker from '../components/DifficultyPicker.jsx';
import BrandLockup from '../components/BrandLockup.jsx';

const PLAY_MODES = [
  { id: 'solo', label: 'Solo vs AI', icon: Bot, blurb: 'Practice against bots' },
  { id: 'friends', label: 'Play with Friends', icon: Users, blurb: 'Open a private table' },
  { id: 'join', label: 'Join a Table', icon: LogIn, blurb: 'Have a room code?' }
];

export default function HomeScreen({
  connected,
  playerName,
  setPlayerName,
  initialJoinCode,
  busy,
  onSolo,
  onCreate,
  onJoin,
  onShowRoster,
  onShowRules
}) {
  const [playMode, setPlayMode] = useState(initialJoinCode ? 'join' : 'solo');
  const [difficulty, setDifficulty] = useState(DEFAULT_DIFFICULTY);
  const [bots, setBots] = useState(2);
  const [handSize, setHandSize] = useState(6);
  const [joinCode, setJoinCode] = useState(initialJoinCode || '');

  const submit = (e) => {
    e.preventDefault();
    if (busy) return;
    if (playMode === 'solo') onSolo({ difficulty, bots, handSize });
    else if (playMode === 'friends') onCreate({ difficulty, handSize });
    else onJoin(joinCode);
  };

  return (
    <div className="app-shell">
      <div className="cinema-bg" />
      <header className="top-nav">
        <BrandLockup sub="ONLINE EDITION" />
        <div className="nav-actions">
          <button type="button" className="ghost-btn" onClick={onShowRoster}>
            <Layers size={16} />
            <span className="hide-xs">{CHARACTERS.length} Cards</span>
          </button>
          <button type="button" className="ghost-btn" onClick={onShowRules}>
            <HelpCircle size={16} />
            <span className="hide-xs">Rules</span>
          </button>
        </div>
      </header>

      <main className="hero-container">
        <div className="hero-left">
          <div className="marquee-pill">
            <Sparkles size={14} />
            <span>
              {CHARACTERS.length} TFI LEGENDS · {MOVIES.length}+ FILMS · REAL-TIME MULTIPLAYER
            </span>
          </div>
          <h1 className="hero-heading">
            MATCH A CO-STAR.
            <br />
            <span className="gold-text">NAME THE FILM.</span>
            <br />
            RULE THE TABLE.
          </h1>
          <p className="hero-copy">
            The Telugu cinema party card game, online. Pick a difficulty, play solo against AI bots or invite
            friends with a room code.
          </p>
          <div className="hero-showcase" aria-hidden="true">
            {['mahesh-babu', 'ss-rajamouli', 'brahmi', 'samantha', 'prabhas'].map((id, i) => (
              <div key={id} className="showcase-card" style={{ '--rot': `${(i - 2) * 5}deg` }}>
                <TfiCard charId={id} size="sm" />
              </div>
            ))}
          </div>
        </div>

        <div className="hero-right">
          <form className="glass-panel lobby-card" onSubmit={submit}>
            <div className="connection-dot-row">
              <span className={`status-dot ${connected ? 'online' : ''}`} />
              <span>{connected ? 'Server live' : 'Connecting…'}</span>
            </div>

            <label className="field-label" htmlFor="stage-name">
              Your stage name
            </label>
            <input
              id="stage-name"
              type="text"
              className="text-input"
              placeholder="e.g. Pokiri Pandu"
              maxLength={20}
              autoComplete="nickname"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
            />

            <div className="play-mode-tabs" role="tablist" aria-label="How do you want to play?">
              {PLAY_MODES.map(({ id, label, icon: Icon, blurb }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={playMode === id}
                  className={`play-mode-tab ${playMode === id ? 'active' : ''}`}
                  onClick={() => setPlayMode(id)}
                >
                  <Icon size={18} />
                  <span className="pm-label">{label}</span>
                  <span className="pm-blurb">{blurb}</span>
                </button>
              ))}
            </div>

            <div className="mode-panel" role="tabpanel">
              {playMode !== 'join' && (
                <>
                  <div className="field-label">Difficulty</div>
                  <DifficultyPicker value={difficulty} onChange={setDifficulty} />

                  <div className="inline-settings">
                    <div className="setting-inline">
                      <span className="field-label">Cards each</span>
                      <div className="segmented small">
                        {HAND_SIZES.map((n) => (
                          <button
                            key={n}
                            type="button"
                            className={handSize === n ? 'active' : ''}
                            onClick={() => setHandSize(n)}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>

                    {playMode === 'solo' && (
                      <div className="setting-inline">
                        <span className="field-label">AI bots</span>
                        <div className="stepper">
                          <button
                            type="button"
                            aria-label="Fewer bots"
                            disabled={bots <= 1}
                            onClick={() => setBots((b) => Math.max(1, b - 1))}
                          >
                            <Minus size={14} />
                          </button>
                          <span aria-live="polite">{bots}</span>
                          <button
                            type="button"
                            aria-label="More bots"
                            disabled={bots >= 5}
                            onClick={() => setBots((b) => Math.min(5, b + 1))}
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}

              {playMode === 'join' && (
                <>
                  <label className="field-label" htmlFor="room-code">
                    Room code
                  </label>
                  <input
                    id="room-code"
                    type="text"
                    className="text-input code-input"
                    placeholder="ABCDE"
                    maxLength={6}
                    autoCapitalize="characters"
                    autoComplete="off"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  />
                  <p className="setting-hint">Ask the host for the 5-letter code, or open their invite link.</p>
                </>
              )}
            </div>

            <button type="submit" className="primary-btn full-width" disabled={busy || !connected}>
              {playMode === 'solo' && (
                <>
                  <Bot size={18} /> <span>{busy ? 'Dealing…' : 'Start Solo Game'}</span>
                </>
              )}
              {playMode === 'friends' && (
                <>
                  <Users size={18} /> <span>{busy ? 'Opening…' : 'Open a Table'}</span>
                </>
              )}
              {playMode === 'join' && (
                <>
                  <LogIn size={18} /> <span>{busy ? 'Joining…' : 'Join Table'}</span>
                </>
              )}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
