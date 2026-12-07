import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { db } from './config/database.js';
import { APP_NAME } from './constants/app.js';
import { startShiftRequestJob } from './jobs/shiftRequest.job.js';
import { startWorkTypeRequestJob } from './jobs/workTypeRequest.job.js';

const server = createApp().listen(env.PORT, () => {
  logger.info(`${APP_NAME} API listening on http://localhost:${env.PORT}`);
});
const shiftRequestJob = startShiftRequestJob();
const workTypeRequestJob = startWorkTypeRequestJob();

/** Graceful shutdown: stop accepting requests, then close the DB pool. */
function shutdown(signal: string) {
  logger.info(`${signal} received, shutting down…`);
  clearInterval(shiftRequestJob);
  clearInterval(workTypeRequestJob);
  server.close(async () => {
    await db.destroy();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
