import { logger } from '../config/logger.js';
import { LIVE_TOPICS, liveEvents } from '../utils/liveEvents.js';
import { attendanceDayService } from '../services/attendance/attendance.day.service.js';
import { attendanceClockService } from '../services/attendance/attendance.clock.service.js';

const HOUR = 60 * 60 * 1000;

/** Closes sessions nobody checked out of (at the shift's automatic check-out time, or the end of the day) and confirms any clean closed day still pending: at start-up, then every hour. */
export function startAttendanceJob() {
  const run = () => attendanceClockService.closeForgotten()
    .then(async (result) => {
      const confirmed = await attendanceDayService.autoConfirm();
      if (!result.closed && !confirmed) return;
      logger.info({ ...result, confirmed }, 'Attendance sessions closed / days confirmed automatically');
      liveEvents.publish(LIVE_TOPICS.attendance);
    })
    .catch((err) => logger.error({ err }, 'Attendance job failed'));
  void run();
  return setInterval(run, HOUR).unref();
}
