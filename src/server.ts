import app from './app';
import { connectDBWithRetry } from './utils/db';

const PORT = process.env.PORT ? Number(process.env.PORT) : 4000;

function main() {
  const server = app.listen(PORT, () => {
    console.log(`API server listening on http://localhost:${PORT}`);
  });
  // connect in background; do not block startup
  connectDBWithRetry();

  process.on('unhandledRejection', (reason) => {
    console.error('Unhandled Rejection:', reason);
  });
  process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception:', err);
  });
  return server;
}

main();
