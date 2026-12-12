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
process.on('uncaughtException', (err) => console.error('[uncaughtException]', err));
