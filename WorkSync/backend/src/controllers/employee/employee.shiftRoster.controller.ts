import type { Request, Response } from 'express';
import { loadAccess } from '../../middlewares/authorize.js';
import { shiftRosterService as service } from '../../services/employee/employee.shiftRoster.service.js';
import type { ShiftRosterQuery } from '../../validators/employee/employee.shiftRoster.validator.js';

const actor = async (req: Request) => ({ userId: req.user!.id, access: await loadAccess(req), ip: req.ip ?? null });

/** HTTP layer for /api/shift-roster. */
export const shiftRosterController = {
  async list(req: Request, res: Response) {
    res.json(await service.list(await loadAccess(req), res.locals.query as ShiftRosterQuery));
  },
  async options(req: Request, res: Response) {
    res.json(await service.options(await loadAccess(req)));
  },
  async edit(req: Request, res: Response) {
    res.json(await service.edit(await actor(req), req.body));
  },
  async exportCsv(req: Request, res: Response) {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="shift-roster.csv"');
    res.send(await service.exportCsv(await loadAccess(req), res.locals.query as ShiftRosterQuery));
  },
};
