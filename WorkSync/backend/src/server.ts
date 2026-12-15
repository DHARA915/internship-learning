import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { db } from './config/database.js';
import { APP_NAME } from './constants/app.js';
import { startShiftRequestJob } from './jobs/shiftRequest.job.js';
import { startWorkTypeRequestJob } from './jobs/workTypeRequest.job.js';
import { startRotationAssignJob } from './jobs/rotationAssign.job.js';
import { startAttendanceJob } from './jobs/attendance.job.js';
import { seed as syncPermissions } from './database/seeders/05_access_control.js';
import { startLeaveJob } from './jobs/leave.job.js';
import { startRecruitmentJob } from './jobs/recruitment.job.js';

// New modules bring new permissions: write them (and the default grants of the system roles) at start-up, so a menu never stays hidden until someone runs `db:seed`.
void syncPermissions(db).then(() => logger.info('Permissions synced')).catch((error: unknown) => logger.error({ err: error }, 'Permission sync failed'));

const server = createApp().listen(env.PORT, () => {
  logger.info(`${APP_NAME} API listening on http://localhost:${env.PORT}`);
});
const shiftRequestJob = startShiftRequestJob();
const workTypeRequestJob = startWorkTypeRequestJob();
const rotationAssignJob = startRotationAssignJob();
const attendanceJob = startAttendanceJob();
const leaveJob = startLeaveJob();
const recruitmentJob = startRecruitmentJob();

/** Graceful shutdown: stop accepting requests, then close the DB pool. */
function shutdown(signal: string) {
  logger.info(`${signal} received, shutting down…`);
  clearInterval(shiftRequestJob);
  clearInterval(workTypeRequestJob);
  clearInterval(rotationAssignJob);
  clearInterval(attendanceJob);
  clearInterval(leaveJob);
  clearInterval(recruitmentJob);
  server.close(async () => {
    await db.destroy();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
