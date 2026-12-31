import fs from 'fs';
import { createApp } from './app';
import { env } from './config/env';
import { closeDatabase, getDatabase } from './database/sqlite';
import { logger } from './utils/logger';

fs.mkdirSync(env.uploadDir, { recursive: true });
getDatabase();

const app = createApp();
const server = app.listen(env.port, () => {
  logger.info(`LectureLens backend running on http://localhost:${env.port}`, {
    env: env.nodeEnv,
  });
});

function shutdown() {
  logger.info('Shutting down LectureLens backend...');
  server.close(() => {
    closeDatabase();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
