import app from './app.js';
import env from './config/env.js';
import db from './models/index.js';
import { connectAndSyncDatabase } from './config/database.js';

let server;

async function startServer() {
  try {
    await connectAndSyncDatabase();

    server = app.listen(env.port, () => {
      console.log(`[Server] Running in ${env.nodeEnv} mode on http://localhost:${env.port}`);
    });
  } catch (error) {
    console.error('[Startup Error]', error);
    process.exit(1);
  }
}

async function shutdown(signal) {
  console.log(`\n[Server] ${signal} received. Shutting down gracefully...`);
  if (server) {
    server.close(async () => {
      await db.sequelize.close();
      console.log('[Server] Closed HTTP server and DB connection.');
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();

