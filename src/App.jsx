import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, WifiOff } from 'lucide-react';
import { useGameSocket } from './hooks/useGameSocket.js';
import HomeScreen from './screens/HomeScreen.jsx';
import LobbyScreen from './screens/LobbyScreen.jsx';
import GameTable from './screens/GameTable.jsx';
import RosterModal from './components/RosterModal.jsx';
import HowToPlayModal from './components/HowToPlayModal.jsx';
import ConfirmModal from './components/ConfirmModal.jsx';
import Toasts from './components/Toasts.jsx';
import {
  playAcceptChime,
  playCardSlap,
  playChallengeBuzzer,
  playWinFanfare,
  setSoundMuted
} from './utils/sound.js';

const NAME_KEY = 'tfi.name';
const MUTE_KEY = 'tfi.muted';

const store = {
  get(key, fallback = '') {
    try {
      return localStorage.getItem(key) ?? fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* ignore */
    }
  }
};

function roomFromUrl() {
  const code = new URLSearchParams(window.location.search).get('room') || '';
  return code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

function setUrlRoom(code) {
  const url = new URL(window.location.href);
  if (code) url.searchParams.set('room', code);
  else url.searchParams.delete('room');
  window.history.replaceState(null, '', url);
}

function playStateSounds(prev, next) {
  if (!prev || !next || prev.code !== next.code) return;
  if (next.winner && !prev.winner) playWinFanfare();
  else if (next.pendingClaim && !prev.pendingClaim) playCardSlap();
  else if (next.discardCount > prev.discardCount) playAcceptChime();
  else if (prev.pendingClaim && !next.pendingClaim && next.discardCount === prev.discardCount) playChallengeBuzzer();
}

export default function App() {
  const [room, setRoom] = useState(null);
  const prevRoomRef = useRef(null);
  const [toasts, setToasts] = useState([]);

  const toast = useCallback((text, kind = 'error') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((t) => [...t.slice(-2), { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800);
  }, []);

  const onState = useCallback((next) => {
    playStateSounds(prevRoomRef.current, next);
    prevRoomRef.current = next;
    setRoom(next);
  }, []);

  const { connected, session, setSession, resuming, replaced, takeOver, emit, leave } = useGameSocket({
    onState,
    onNotice: (text) => toast(text, 'info')
  });

  const [playerName, setPlayerNameState] = useState(() => store.get(NAME_KEY));
  const setPlayerName = (v) => {
    setPlayerNameState(v);
    store.set(NAME_KEY, v);
  };
  const [muted, setMuted] = useState(() => store.get(MUTE_KEY) === '1');
  useEffect(() => setSoundMuted(muted), [muted]);

  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [modal, setModal] = useState(null); // 'roster' | 'rules' | 'leave'
  const [initialJoinCode] = useState(roomFromUrl);

  const myId = session?.playerId || null;
  const isHost = Boolean(room && room.hostId === myId);

  useEffect(() => {
    if (room?.code) setUrlRoom(room.code);
  }, [room?.code]);

  /** Emit an action and surface errors as toasts. */
  const emitAction = useCallback(
    async (event, payload) => {
      const res = await emit(event, payload);
      if (res?.error && !res.stale) toast(res.error);
      return res;
    },
    [emit, toast]
  );

  const requireName = () => {
    const name = playerName.trim();
    if (!name) {
      toast('Enter a stage name first');
      document.getElementById('stage-name')?.focus();
      return null;
    }
    return name;
  };

  async function handleCreate({ difficulty, handSize, bots = 0, autoStart = false }) {
    const name = autoStart ? playerName.trim() || 'TFI Fan' : requireName();
    if (!name) return;
    if (autoStart && !playerName.trim()) setPlayerName(name);
    setBusy(true);
    const res = await emitAction('room:create', { name, settings: { difficulty, handSize }, bots });
    if (res.ok) {
      setSession({ token: res.token, playerId: res.playerId, code: res.code });
      if (autoStart) await emitAction('game:start');
    }
    setBusy(false);
  }

  async function handleJoin(code) {
    const name = requireName();
    if (!name) return;
    if (!code || code.length < 4) return toast('Enter the 5-letter room code');
    setBusy(true);
    const res = await emitAction('room:join', { code, name });
    if (res.ok) setSession({ token: res.token, playerId: res.playerId, code: res.code });
    setBusy(false);
  }

  async function handleInvite() {
    const url = `${window.location.origin}/?room=${room.code}`;
    const text = `Join my TFI Banisa table! Code: ${room.code}`;
    if (navigator.share && window.matchMedia?.('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title: 'TFI Banisa', text, url });
        return;
      } catch {
        /* user cancelled → fall back to copy */
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast(`Share this link: ${url}`, 'info');
    }
  }

  async function confirmLeave() {
    setModal(null);
    await leave();
    prevRoomRef.current = null;
    setUrlRoom(null);
  }

  const toggleMute = () => {
    setMuted((m) => {
      store.set(MUTE_KEY, m ? '0' : '1');
      return !m;
    });
  };

  const showConnBanner = Boolean(session && !connected && !replaced);
  useEffect(() => {
    document.body.classList.toggle('has-conn-banner', showConnBanner);
  }, [showConnBanner]);

  // --------------------------------------------------------------- render
  let screen;
  if (replaced) {
    screen = (
      <div className="app-shell splash">
        <div className="cinema-bg" />
        <div className="splash-inner">
          <p className="splash-title">Your table is open in another tab or device.</p>
          <button type="button" className="primary-btn" onClick={takeOver}>
            Play here instead
          </button>
          <button type="button" className="ghost-btn" onClick={confirmLeave}>
            Back to home
          </button>
        </div>
      </div>
    );
  } else if (session && !room) {
    screen = (
      <div className="app-shell splash">
        <div className="cinema-bg" />
        <div className="splash-inner">
          <Loader2 className="spin" size={30} />
          <p>{resuming || !connected ? 'Rejoining your table…' : 'Loading table…'}</p>
          <button type="button" className="ghost-btn" onClick={confirmLeave}>
            Back to home
          </button>
        </div>
      </div>
    );
  } else if (!room) {
    screen = (
      <HomeScreen
        connected={connected}
        playerName={playerName}
        setPlayerName={setPlayerName}
        initialJoinCode={initialJoinCode}
        busy={busy}
        onSolo={(opts) => handleCreate({ ...opts, autoStart: true })}
        onCreate={handleCreate}
        onJoin={handleJoin}
        onShowRoster={() => setModal('roster')}
        onShowRules={() => setModal('rules')}
      />
    );
  } else if (room.status === 'lobby') {
    screen = (
      <LobbyScreen
        room={room}
        myId={myId}
        isHost={isHost}
        copied={copied}
        onInvite={handleInvite}
        onLeave={() => setModal('leave')}
        onShowRoster={() => setModal('roster')}
        emitAction={emitAction}
      />
    );
  } else {
    screen = (
      <GameTable
        room={room}
        myId={myId}
        isHost={isHost}
        muted={muted}
        onToggleMute={toggleMute}
        onLeave={() => setModal('leave')}
        onShowRoster={() => setModal('roster')}
        onShowRules={() => setModal('rules')}
        emitAction={emitAction}
        toast={toast}
      />
    );
  }

  return (
    <>
      {showConnBanner && (
        <div className="connection-banner" role="status">
          <WifiOff size={15} />
          <span>Reconnecting… your seat and cards are saved.</span>
        </div>
      )}
      {screen}
      {modal === 'roster' && <RosterModal onClose={() => setModal(null)} />}
      {modal === 'rules' && <HowToPlayModal onClose={() => setModal(null)} />}
      {modal === 'leave' && (
        <ConfirmModal
          title="Leave this table?"
          body={
            room?.status === 'playing'
              ? 'Your cards go back into the deck and you will lose your seat in this round.'
              : 'You can rejoin with the room code while the table is open.'
          }
          confirmLabel="Leave table"
          onConfirm={confirmLeave}
          onCancel={() => setModal(null)}
        />
      )}
      <Toasts toasts={toasts} />
    </>
  );
}
