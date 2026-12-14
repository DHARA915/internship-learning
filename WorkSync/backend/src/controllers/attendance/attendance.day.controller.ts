import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { AppError } from '../../utils/AppError.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { attendanceDayService as dayService } from '../../services/attendance/attendance.day.service.js';
import { attendanceRequestService as requestService } from '../../services/attendance/attendance.request.service.js';
import { attendanceDashboardService as dashboardService } from '../../services/attendance/attendance.dashboard.service.js';
import type { AttendanceQuery } from '../../validators/attendance/attendance.day.validator.js';
import type { DashboardQuery } from '../../validators/attendance/attendance.dashboard.validator.js';
import type { RequestBody, RequestQuery } from '../../validators/attendance/attendance.request.validator.js';

/** Reads a positive integer route param, 404-ing (rather than letting it hit the database as NaN) when it is not one. */
const idParam = (req: Request, name = 'id') => {
  const id = Number(req.params[name]);
  if (!Number.isInteger(id) || id < 1) throw AppError.notFound('Not found');
  return id;
};
/** The signed-in user plus their resolved access, for services that need to know who is acting. */
const actor = async (req: Request) => ({ userId: req.user!.id, access: await loadAccess(req) });

/** HTTP layer for /api/attendance/attendances, /requests and /dashboard. */
export const attendanceDayController = {
  /** Lists attendance days within the viewer's scope (own or team), filtered and paged. */
  async list(req: Request, res: Response) { res.json(await dayService.list(await loadAccess(req), res.locals.query as AttendanceQuery)); },
  /** Streams the filtered attendance list as a CSV download. */
  async exportCsv(req: Request, res: Response) {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="attendances.csv"');
    res.send(await dayService.exportCsv(await loadAccess(req), res.locals.query as AttendanceQuery));
  },
  /** One day's detail: its sessions and its requests. */
  async get(req: Request, res: Response) { res.json(await dayService.get(await loadAccess(req), idParam(req))); },
  /** HR adds a missed day for an employee; confirmed immediately since HR made it. */
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await dayService.create(await loadAccess(req), req.body, req.user!.id)); },
  /** HR corrects one session's times directly, without going through a request. */
  async editSession(req: Request, res: Response) { res.json(await dayService.editSession(await loadAccess(req), idParam(req), idParam(req, 'sessionId'), req.body, req.user!.id)); },
  /** Deletes an attendance day (and its requests) within the viewer's scope. */
  async remove(req: Request, res: Response) { await dayService.remove(await loadAccess(req), idParam(req)); res.status(HTTP_STATUS.NO_CONTENT).end(); },
  /** The Attendance dashboard's numbers (own or team) for the viewer. */
  async dashboard(req: Request, res: Response) { res.json(await dashboardService.get(await loadAccess(req), res.locals.query as DashboardQuery)); },
};

export const attendanceRequestController = {
  /** Lists requests: own ("My Requests") or the ones waiting for the viewer's decision. */
  async list(req: Request, res: Response) { res.json(await requestService.list(await loadAccess(req), res.locals.query as RequestQuery)); },
  /** The signed-in employee's shift on a date, so the request form can show it. */
  async shiftOn(req: Request, res: Response) { res.json(await requestService.shiftOn(await loadAccess(req), (res.locals.query as { date: string }).date)); },
  /** One request's detail. */
  async get(req: Request, res: Response) { res.json(await requestService.get(await loadAccess(req), idParam(req))); },
  /** Raises a new time-correction, confirmation or overtime request for the signed-in employee. */
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await requestService.create(await actor(req), req.body as RequestBody)); },
  /** Changes the signed-in employee's own request while it is still waiting. */
  async update(req: Request, res: Response) { res.json(await requestService.update(await actor(req), idParam(req), req.body as RequestBody)); },
  /** Deletes a request: the employee's own, or (with rights) someone else's that is not approved. */
  async remove(req: Request, res: Response) { await requestService.remove(await loadAccess(req), idParam(req)); res.status(HTTP_STATUS.NO_CONTENT).end(); },
  /** Approves a request; applies its effect (time change, day confirmation or overtime). */
  async approve(req: Request, res: Response) { res.json(await requestService.approve(await actor(req), idParam(req), (req.body as { reason?: string }).reason)); },
  /** Rejects a request with a required reason. */
  async reject(req: Request, res: Response) { res.json(await requestService.reject(await actor(req), idParam(req), (req.body as { reason: string }).reason)); },
  /** Approves many requests at once; ones that cannot be decided are skipped with a reason. */
  async bulkApprove(req: Request, res: Response) {
    const { ids, reason } = req.body as { ids: number[]; reason?: string };
    res.json(await requestService.bulk(await actor(req), ids, 'approve', reason));
  },
  /** Rejects many requests at once; ones that cannot be decided are skipped with a reason. */
  async bulkReject(req: Request, res: Response) {
    const { ids, reason } = req.body as { ids: number[]; reason?: string };
    res.json(await requestService.bulk(await actor(req), ids, 'reject', reason));
  },
};
