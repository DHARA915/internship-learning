import { Router } from 'express';
import { PERMISSION_KEYS } from '../../constants/permissions.js';
import { authorize } from '../../middlewares/authorize.js';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { LIVE_TOPICS, liveEvents } from '../../utils/liveEvents.js';
import { rotationAssignController } from '../../controllers/employee/employee.rotationAssign.controller.js';
import { bulkActiveSchema, bulkIdsSchema, rotationAssignQuerySchema } from '../../validators/employee/employee.rotationAssign.validator.js';
import type { RotationKind } from '../../types/employee/employee.rotationAssign.types.js';

const PERMS = { shift: PERMISSION_KEYS.rotatingShift, work_type: PERMISSION_KEYS.rotatingWorkType } as const;
const REQUEST_TOPICS = { shift: LIVE_TOPICS.shiftRequests, work_type: LIVE_TOPICS.workTypeRequests } as const;
const TOPICS = { shift: LIVE_TOPICS.rotatingShifts, work_type: LIVE_TOPICS.rotatingWorkTypes } as const;

/**
 * Employee → Work Schedules → Rotating Shift Assign / Rotating Work Type Assign. Row-level rules (scope, status,
 * clashes with requests) run in the service; each row carries `can`.
 */
function build(kind: RotationKind) {
  const router = Router();
  const perms = PERMS[kind];
  const controller = rotationAssignController(kind);
  router.use(liveEvents.publishOnChange(TOPICS[kind]));
  // Assigning a rotation closes the employee's pending requests, so open request pages refresh too.
  router.use(liveEvents.publishOnChange(REQUEST_TOPICS[kind]));
  router.get('/events', authorize(perms.view), liveEvents.stream(TOPICS[kind]));
  router.get('/', authorize(perms.view), validateQuery(rotationAssignQuerySchema), controller.list);
  router.get('/options', authorize(perms.view), controller.options);
  router.post('/', authorize(perms.create), controller.create);
  router.post('/bulk-active', authorize(perms.edit), validate(bulkActiveSchema), controller.bulkActive);
  router.post('/bulk-delete', authorize(perms.delete), validate(bulkIdsSchema), controller.bulkRemove);
  router.get('/:id', authorize(perms.view), controller.get);
  router.put('/:id', authorize(perms.edit), controller.update);
  router.post('/:id/archive', authorize(perms.edit), controller.archive);
  router.post('/:id/unarchive', authorize(perms.edit), controller.unarchive);
  router.delete('/:id', authorize(perms.delete), controller.remove);
  return router;
}

export const rotatingShiftAssignRouter = build('shift');
export const rotatingWorkTypeAssignRouter = build('work_type');
