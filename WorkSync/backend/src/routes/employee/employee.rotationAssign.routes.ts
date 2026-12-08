import { Router } from 'express';
import { P } from '../../constants/permissions.js';
import { authorize } from '../../middlewares/authorize.js';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { LIVE_TOPICS, liveEvents } from '../../utils/liveEvents.js';
import { rotationAssignController } from '../../controllers/employee/employee.rotationAssign.controller.js';
import { bulkActiveSchema, bulkIdsSchema, rotationAssignQuerySchema } from '../../validators/employee/employee.rotationAssign.validator.js';
import type { RotationKind } from '../../types/employee/employee.rotationAssign.types.js';

const PERMS = { shift: P.rotatingShift, work_type: P.rotatingWorkType } as const;
const REQUEST_TOPICS = { shift: LIVE_TOPICS.shiftRequests, work_type: LIVE_TOPICS.workTypeRequests } as const;
const TOPICS = { shift: LIVE_TOPICS.rotatingShifts, work_type: LIVE_TOPICS.rotatingWorkTypes } as const;

/**
 * Employee → Work Schedules → Rotating Shift Assign / Rotating Work Type Assign. Row-level rules (scope, status,
 * clashes with requests) run in the service; each row carries `can`.
 */
function build(kind: RotationKind) {
  const router = Router();
  const p = PERMS[kind];
  const c = rotationAssignController(kind);
  router.use(liveEvents.publishOnChange(TOPICS[kind]));
  // Assigning a rotation closes the employee's pending requests, so open request pages refresh too.
  router.use(liveEvents.publishOnChange(REQUEST_TOPICS[kind]));
  router.get('/events', authorize(p.view), liveEvents.stream(TOPICS[kind]));
  router.get('/', authorize(p.view), validateQuery(rotationAssignQuerySchema), c.list);
  router.get('/options', authorize(p.view), c.options);
  router.post('/', authorize(p.create), c.create);
  router.post('/bulk-active', authorize(p.edit), validate(bulkActiveSchema), c.bulkActive);
  router.post('/bulk-delete', authorize(p.delete), validate(bulkIdsSchema), c.bulkRemove);
  router.get('/:id', authorize(p.view), c.get);
  router.put('/:id', authorize(p.edit), c.update);
  router.post('/:id/archive', authorize(p.edit), c.archive);
  router.post('/:id/unarchive', authorize(p.edit), c.unarchive);
  router.delete('/:id', authorize(p.delete), c.remove);
  return router;
}

export const rotatingShiftAssignRouter = build('shift');
export const rotatingWorkTypeAssignRouter = build('work_type');
