import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

const SESSION_KEY = 'tfi.session.v2';
const PENDING_LEAVE_KEY = 'tfi.pendingLeave';
// Per-tab: "I chose Back to home in this tab", so a reload here must not
// steal the seat back from the tab that took it over.
const DETACHED_KEY = 'tfi.detachedToken';

function readDetached() {
  try {
    return sessionStorage.getItem(DETACHED_KEY);
  } catch {
    return null;
  }
}
function writeDetached(token) {
  try {
    if (token) sessionStorage.setItem(DETACHED_KEY, token);
    else sessionStorage.removeItem(DETACHED_KEY);
  } catch {
    /* ignore */
  }
}

// One id per page load (not sessionStorage: "Duplicate tab" copies that).
const TAB_ID = (globalThis.crypto?.randomUUID?.() || `${Date.now()}${Math.random()}`).replace(/[^A-Za-z0-9]/g, '').slice(0, 32);

const ls = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      if (v == null) localStorage.removeItem(k);
      else localStorage.setItem(k, v);
    } catch {
      /* ignore */
    }
  }
};

function readSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    const s = raw ? JSON.parse(raw) : null;
    if (s?.token && s.token === readDetached()) return null;
    return s;
  } catch {
    return null;
  }
}

function writeSession(session) {
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    /* private mode / storage full: the game still works until reload */
  }
}

/**
 * Owns the socket and the player's session.
 *
 * Why players no longer "log out" when switching tabs:
 *   - identity is the server-issued token in localStorage, not socket.id;
 *   - the token is sent on every (re)connect, so a dropped socket re-attaches
 *     to the same seat automatically;
 *   - when the tab becomes visible / the network comes back we force a
 *     reconnect (mobile browsers often kill sockets in the background) and ask
 *     for a fresh snapshot.
 */
export function useGameSocket({ onState, onNotice } = {}) {
  const socketRef = useRef(null);
  const sessionRef = useRef(readSession());
  const lastVersionRef = useRef(0);
  const onStateRef = useRef(onState);
  const onNoticeRef = useRef(onNotice);
  onStateRef.current = onState;
  onNoticeRef.current = onNotice;

  const [connected, setConnected] = useState(false);
  const [session, setSessionState] = useState(sessionRef.current);
  const [resuming, setResuming] = useState(Boolean(sessionRef.current));
  const [replaced, setReplaced] = useState(false);
  const replacedRef = useRef(false);
  // A fresh page load is an explicit "play here"; automatic reconnects are not.
  const takeoverRef = useRef(true);

  const setSession = useCallback((next) => {
    if (next) writeDetached(null);
    sessionRef.current = next;
    writeSession(next);
    setSessionState(next);
    lastVersionRef.current = 0;
  }, []);

  useEffect(() => {
    const socket = io(import.meta.env.VITE_SERVER_URL || undefined, {
      // Function form: re-evaluated on every reconnect so the latest token is used.
      auth: (cb) =>
        cb(
          sessionRef.current?.token
            ? { token: sessionRef.current.token, tabId: TAB_ID, takeover: takeoverRef.current }
            : { tabId: TAB_ID }
        ),
      reconnection: true,
      reconnectionDelay: 500,
      reconnectionDelayMax: 4000,
      timeout: 10000
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      if (!sessionRef.current) {
        setResuming(false);
        takeoverRef.current = false;
      }
      // "Leave" pressed while offline: finish it now.
      const pendingLeave = ls.get(PENDING_LEAVE_KEY);
      if (pendingLeave) {
        socket.emit('session:leave', { token: pendingLeave }, () => ls.set(PENDING_LEAVE_KEY, null));
      }
    });
    socket.on('disconnect', () => setConnected(false));

    socket.on('session:resumed', () => {
      takeoverRef.current = false;
      setResuming(false);
      replacedRef.current = false;
      setReplaced(false);
    });
    socket.on('session:invalid', () => {
      setSession(null);
      setResuming(false);
      onStateRef.current?.(null);
      onNoticeRef.current?.('Your previous table has closed.');
    });
    socket.on('session:replaced', () => {
      // Another tab/device took this seat. Don't auto-reconnect (that would
      // steal it back and ping-pong); wait for the user to choose.
      replacedRef.current = true;
      setReplaced(true);
      onStateRef.current?.(null);
      socket.disconnect();
    });
    socket.on('session:kicked', () => {
      setSession(null);
      onStateRef.current?.(null);
      onNoticeRef.current?.('The host removed you from the table.');
    });

    socket.on('room:state', (state) => {
      if (state.version && state.version < lastVersionRef.current) return; // stale
      lastVersionRef.current = state.version || 0;
      setResuming(false);
      onStateRef.current?.(state);
    });

    const wake = () => {
      if (document.visibilityState !== 'visible' || replacedRef.current) return;
      if (!socket.connected) socket.connect();
      else if (!sessionRef.current) setConnected(true);
      else {
        // A half-dead socket may still claim to be connected: if the sync
        // isn't acknowledged quickly, force a fresh connection.
        socket.timeout(4000).emit('room:sync', {}, (err) => {
          if (!err) setConnected(true); // the socket survived a short outage
          else if (!replacedRef.current) {
            socket.disconnect();
            socket.connect();
          }
        });
      }
    };
    // The browser knows the network is gone long before a heartbeat times out.
    const offline = () => setConnected(false);
    window.addEventListener('offline', offline);
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    window.addEventListener('pageshow', wake);
    window.addEventListener('focus', wake);

    return () => {
      window.removeEventListener('offline', offline);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
      window.removeEventListener('pageshow', wake);
      window.removeEventListener('focus', wake);
      socket.disconnect();
    };
  }, [setSession]);

  /** Emit with a promise + timeout so the UI can never hang on a lost ack. */
  const emit = useCallback((event, payload = {}, timeoutMs = 8000) => {
    const socket = socketRef.current;
    return new Promise((resolve) => {
      if (!socket || !socket.connected) {
        resolve({ error: 'Reconnecting… try again in a moment.' });
        return;
      }
      socket.timeout(timeoutMs).emit(event, payload, (err, res) => {
        if (err) resolve({ error: 'Server did not respond. Check your connection.' });
        else resolve(res || {});
      });
    });
  }, []);

  /** Re-claim the seat in this tab after it was opened elsewhere. */
  const takeOver = useCallback(() => {
    takeoverRef.current = true;
    replacedRef.current = false;
    setReplaced(false);
    setResuming(true);
    socketRef.current?.connect();
  }, []);

  const leave = useCallback(async () => {
    if (replacedRef.current) {
      // Seat lives on in the other tab; just forget it here (and on reload).
      writeDetached(sessionRef.current?.token);
      replacedRef.current = false;
      setReplaced(false);
      sessionRef.current = null;
      setSessionState(null);
      onStateRef.current?.(null);
      socketRef.current?.connect();
      return;
    }
    const token = sessionRef.current?.token;
    if (token) {
      const res = await emit('room:leave', {}, 3000);
      if (res.error && res.code !== 'NO_ROOM') ls.set(PENDING_LEAVE_KEY, token); // retry on reconnect
    }
    setSession(null);
    onStateRef.current?.(null);
  }, [emit, setSession]);

  return { connected, session, setSession, resuming, replaced, takeOver, emit, leave };
}
