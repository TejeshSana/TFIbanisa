import { createGameServer } from './app.js';

const PORT = Number(process.env.PORT) || 3000;
const { server, close } = createGameServer();

server.listen(PORT, () => {
  console.log(`TFI Banisa Online server listening on http://localhost:${PORT}`);
});

let shuttingDown = false;
for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`${sig} received, shutting down…`);
    const force = setTimeout(() => process.exit(1), 5000);
    force.unref();
    await close();
    process.exit(0);
  });
}

process.on('unhandledRejection', (err) => console.error('[unhandledRejection]', err));
// State may be inconsistent after an uncaught exception: log and exit so the
// process manager (Docker / systemd / PM2 / Render) restarts us cleanly.
process.on('uncaughtException', (err) => {
  console.error('[uncaughtException]', err);
  process.exit(1);
});
