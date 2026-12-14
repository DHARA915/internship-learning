import type { Request, Response } from 'express';
import { loadAccess } from '../../middlewares/authorize.js';
import { attendanceClockService as clockService } from '../../services/attendance/attendance.clock.service.js';
import { attendanceActivityService as activityService } from '../../services/attendance/attendance.activity.service.js';
import type { ActivityQuery } from '../../validators/attendance/attendance.activity.validator.js';

/** HTTP layer for /api/attendance/clock and /api/attendance/activities. */
export const attendanceClockController = {
  /** Where the signed-in employee's clock is right now (for the top bar). */
  async state(req: Request, res: Response) {
    res.json(await clockService.state(await loadAccess(req)));
  },
  /** Starts a session for the signed-in employee; refused if one is already running. */
  async checkIn(req: Request, res: Response) {
    res.json(await clockService.checkIn(await loadAccess(req)));
  },
  /** Closes the signed-in employee's running session and recomputes the day's totals. */
  async checkOut(req: Request, res: Response) {
    res.json(await clockService.checkOut(await loadAccess(req)));
  },
  /** Lists check-in / check-out sessions within the viewer's scope. */
  async activities(req: Request, res: Response) {
    res.json(await activityService.list(await loadAccess(req), res.locals.query as ActivityQuery));
  },
};
