import { logger } from '../config/logger.js';
import { LIVE_TOPICS, liveEvents } from '../utils/liveEvents.js';
import { rotationAssignService } from '../services/employee/employee.rotationAssign.service.js';

const HOUR = 60 * 60 * 1000;

/** Moves employees on a rotation to today's shift / work type: at start-up, then every hour. */
export function startRotationAssignJob() {
  const run = async () => {
    for (const [kind, topic] of [['shift', LIVE_TOPICS.rotatingShifts], ['work_type', LIVE_TOPICS.rotatingWorkTypes]] as const) {
      try {
        const row = await rotationAssignService.runDue(kind);
        if (row.changed) {
          logger.info({ kind, ...row }, 'Rotations switched');
          liveEvents.publish(topic);
        }
      } catch (err) {
        logger.error({ err, kind }, 'Rotation job failed');
      }
    }
  };
  void run();
  return setInterval(() => void run(), HOUR).unref();
}
