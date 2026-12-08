import { logger } from '../config/logger.js';
import { LIVE_TOPICS, liveEvents } from '../utils/liveEvents.js';
import { workTypeRequestService } from '../services/employee/employee.workTypeRequest.service.js';

const HOUR = 60 * 60 * 1000;

/** Expires undecided work type requests, applies approved ones on their date and reverts temporary ones: at start-up, then every hour. */
export function startWorkTypeRequestJob() {
  const run = () => workTypeRequestService.runDue()
    .then((result) => {
      if (!result.expired && !result.applied && !result.reverted) return;
      logger.info(result, 'Work type requests expired / applied / reverted');
      liveEvents.publish(LIVE_TOPICS.workTypeRequests);
    })
    .catch((err) => logger.error({ err }, 'Work type request job failed'));
  void run();
  return setInterval(run, HOUR).unref();
}
