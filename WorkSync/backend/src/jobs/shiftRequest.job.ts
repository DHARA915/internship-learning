import { logger } from '../config/logger.js';
import { shiftRequestService } from '../services/employee/employee.shiftRequest.service.js';

const HOUR = 60 * 60 * 1000;

/** Applies approved shift requests on their date and reverts temporary ones: at start-up, then every hour. */
export function startShiftRequestJob() {
  const run = () => shiftRequestService.runDue()
    .then((r) => { if (r.applied || r.reverted) logger.info(r, 'Shift requests applied / reverted'); })
    .catch((err) => logger.error({ err }, 'Shift request job failed'));
  void run();
  return setInterval(run, HOUR).unref();
}
