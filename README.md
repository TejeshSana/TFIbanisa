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

Environment variables: `PORT` (default 3000), `CORS_ORIGIN` (comma-separated, default `*`), `VITE_SERVER_URL` (client build, if the API is on another host).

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
