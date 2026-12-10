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

const idParam = (req: Request, name = 'id') => {
  const id = Number(req.params[name]);
  if (!Number.isInteger(id) || id < 1) throw AppError.notFound('Not found');
  return id;
};
const actor = async (req: Request) => ({ userId: req.user!.id, access: await loadAccess(req) });

/** HTTP layer for /api/attendance/attendances, /requests and /dashboard. */
export const attendanceDayController = {
  async list(req: Request, res: Response) { res.json(await dayService.list(await loadAccess(req), res.locals.query as AttendanceQuery)); },
  async exportCsv(req: Request, res: Response) {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="attendances.csv"');
    res.send(await dayService.exportCsv(await loadAccess(req), res.locals.query as AttendanceQuery));
  },
  async get(req: Request, res: Response) { res.json(await dayService.get(await loadAccess(req), idParam(req))); },
  async validate(req: Request, res: Response) {
    const { ids, validated } = req.body as { ids: number[]; validated: boolean };
    res.json(await dayService.validate(await loadAccess(req), ids, validated, req.user!.id));
  },
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await dayService.create(await loadAccess(req), req.body)); },
  async editSession(req: Request, res: Response) { res.json(await dayService.editSession(await loadAccess(req), idParam(req), idParam(req, 'sessionId'), req.body)); },
  async remove(req: Request, res: Response) { await dayService.remove(await loadAccess(req), idParam(req)); res.status(HTTP_STATUS.NO_CONTENT).end(); },
  async dashboard(req: Request, res: Response) { res.json(await dashboardService.get(await loadAccess(req), res.locals.query as DashboardQuery)); },
};

export const attendanceRequestController = {
  async list(req: Request, res: Response) { res.json(await requestService.list(await loadAccess(req), res.locals.query as RequestQuery)); },
  async shiftOn(req: Request, res: Response) { res.json(await requestService.shiftOn(await loadAccess(req), (res.locals.query as { date: string }).date)); },
  async get(req: Request, res: Response) { res.json(await requestService.get(await loadAccess(req), idParam(req))); },
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await requestService.create(await actor(req), req.body as RequestBody)); },
  async update(req: Request, res: Response) { res.json(await requestService.update(await actor(req), idParam(req), req.body as RequestBody)); },
  async remove(req: Request, res: Response) { await requestService.remove(await loadAccess(req), idParam(req)); res.status(HTTP_STATUS.NO_CONTENT).end(); },
  async approve(req: Request, res: Response) { res.json(await requestService.approve(await actor(req), idParam(req), (req.body as { reason?: string }).reason)); },
  async reject(req: Request, res: Response) { res.json(await requestService.reject(await actor(req), idParam(req), (req.body as { reason: string }).reason)); },
  async bulkApprove(req: Request, res: Response) {
    const { ids, reason } = req.body as { ids: number[]; reason?: string };
    res.json(await requestService.bulk(await actor(req), ids, 'approve', reason));
  },
  async bulkReject(req: Request, res: Response) {
    const { ids, reason } = req.body as { ids: number[]; reason?: string };
    res.json(await requestService.bulk(await actor(req), ids, 'reject', reason));
  },
};
