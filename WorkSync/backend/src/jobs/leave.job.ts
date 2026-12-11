import { logger } from '../config/logger.js';
import { leaveCycleService } from '../services/leave/leave.cycle.service.js';

const HOUR = 60 * 60 * 1000;

/** Starts new balance cycles and expires carried-forward days: at start-up, then every hour (a run with nothing due changes nothing). */
export function startLeaveJob() {
  const run = () => leaveCycleService.run()
    .then((result) => { if (result.reset || result.expired) logger.info(result, 'Leave balances reset / carried-forward days expired automatically'); })
    .catch((err) => logger.error({ err }, 'Leave job failed'));
  void run();
  return setInterval(run, HOUR).unref();
}
