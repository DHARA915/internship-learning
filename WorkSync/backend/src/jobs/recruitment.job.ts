import { logger } from '../config/logger.js';
import { openJobService } from '../services/recruitment/recruitment.openJob.service.js';

const HOUR = 60 * 60 * 1000;

/** Closes every Open job whose closing date has passed (which also auto-closes its own recruitment): at start-up, then every hour. */
export function startRecruitmentJob() {
  const run = () => openJobService.closeExpired()
    .then((closed) => { if (closed) logger.info({ closed }, 'Open jobs past their closing date were closed automatically'); })
    .catch((err) => logger.error({ err }, 'Recruitment auto-close job failed'));
  void run();
  return setInterval(run, HOUR).unref();
}
