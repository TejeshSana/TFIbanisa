# TFI Banisa Online

Real-time multiplayer Telugu cinema card game. Match the center card with a co-star or crew member from your hand, name the film you both worked on, and be the first to empty your hand.

## Run it

```bash
npm ci
npm run build      # builds the React client into dist/
npm start          # serves client + Socket.IO on http://localhost:3000
```

During development run `npm run dev` (server on :3000) and `npm run dev:client` (Vite on :5173, proxies `/socket.io`).

```bash
npm test           # engine unit tests + multi-client socket integration tests
```

Environment variables:

- `PORT` (default 3000)
- `CORS_ORIGIN` — comma-separated allowed origins (default `*`)
- `TRUST_PROXY=1` — set **only** when running behind exactly one reverse proxy (Render, Railway, nginx…) that appends `X-Forwarded-For`; per-IP limits then use the proxy-reported client IP. Without a proxy, leave it unset.
- `VITE_SERVER_URL` — client build only, if the API lives on another host.

Game state lives in server memory: a restart/redeploy ends running tables. Run it under a process manager (Docker, systemd, PM2, or your host's) — the server exits on an unexpected error so it can be restarted cleanly.

## Game modes

| Mode | Cards in deck | Who's in it |
|---|---|---|
| 🍿 Easy | 45 | The most "guessable" cards: big stars and busy character artists who share lots of films with each other |
| 🎬 Medium | 75 | Adds more heroines, directors and composers |
| 🔥 Hard | all 109 | Every card, including rare newcomers and niche crew |

Pools are computed automatically from the film database (`shared/modes.js`): characters are ranked by how many co-stars they share films with *inside the pool*, so Easy cards mostly match each other. Adding movies or characters to `shared/tfiData.js` re-balances the pools. If a big table needs more cards than the pool has (e.g. 8 players × 8 cards on Easy), the next-easiest cards are added automatically.

Host also picks cards per player (4 / 6 / 8) and verification (table vote, or TFI DB labels).

## Connection model

- On create/join the server issues a secret **session token** (stored in `localStorage`) and a public player id. The token is sent with every (re)connect, so switching tabs, locking the phone, a flaky network or a page reload re-attaches you to the **same seat with the same hand**.
- A dropped player is shown as *reconnecting*; their seat is kept for 2 min in the lobby and 5 min during a round. Their turn timer keeps running, and they never block a vote.
- Opening the same table in a second tab moves the seat there; the first tab offers "Play here instead".
- Only **Leave** (with confirmation) or an expired grace period removes a player. Leaving returns their cards to the deck.

## Hardening

- Per-socket rate limiting (floods get cut off), per-IP caps on connections (40) and table creation (20 / 10 min)
- All input validated server-side (names, codes, settings, card ids); other players' hands are never sent to clients
- Votes carry a claim id so a late click can't hit the next play; offline voters keep a claim open until its 15 s timer
- An offline player's turn is cut to 10 s; an offline host hands over to an online player after 20 s
- React error boundary so a render error never leaves a blank screen

## Project layout

```
server/gameEngine.js   pure game rules (no timers / sockets) — unit tested
server/app.js          Express + Socket.IO: sessions, reconnection, timers, rate limiting
server/index.js        process entry, graceful shutdown
shared/                card + film database, difficulty modes
src/hooks/useGameSocket.js   socket + session resume on the client
src/screens/           Home (mode picker), Lobby, GameTable
tests/                 node:test suites
```
