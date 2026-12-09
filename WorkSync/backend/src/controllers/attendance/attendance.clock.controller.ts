import type { Request, Response } from 'express';
import { loadAccess } from '../../middlewares/authorize.js';
import { attendanceClockService as clockService } from '../../services/attendance/attendance.clock.service.js';
import { attendanceActivityService as activityService } from '../../services/attendance/attendance.activity.service.js';
import type { ActivityQuery } from '../../validators/attendance/attendance.activity.validator.js';

/** HTTP layer for /api/attendance/clock and /api/attendance/activities. */
export const attendanceClockController = {
  async state(req: Request, res: Response) {
    res.json(await clockService.state(await loadAccess(req)));
  },
  async checkIn(req: Request, res: Response) {
    res.json(await clockService.checkIn(await loadAccess(req)));
  },
  async checkOut(req: Request, res: Response) {
    res.json(await clockService.checkOut(await loadAccess(req)));
  },
  async activities(req: Request, res: Response) {
    res.json(await activityService.list(await loadAccess(req), res.locals.query as ActivityQuery));
  },
};
