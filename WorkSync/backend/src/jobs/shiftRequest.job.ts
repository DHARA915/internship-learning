import { logger } from '../config/logger.js';
import { LIVE_TOPICS, liveEvents } from '../utils/liveEvents.js';
import { shiftRequestService } from '../services/employee/employee.shiftRequest.service.js';

const HOUR = 60 * 60 * 1000;

/** Expires undecided requests, applies approved ones on their date and reverts temporary ones: at start-up, then every hour. */
export function startShiftRequestJob() {
  const run = () => shiftRequestService.runDue()
    .then((result) => {
      if (!result.expired && !result.applied && !result.reverted) return;
      logger.info(result, 'Shift requests expired / applied / reverted');
      liveEvents.publish(LIVE_TOPICS.shiftRequests);
    })
    .catch((err) => logger.error({ err }, 'Shift request job failed'));
  void run();
  return setInterval(run, HOUR).unref();
}
