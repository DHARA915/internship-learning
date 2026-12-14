import type { Request, Response } from 'express';
import { loadAccess } from '../../middlewares/authorize.js';
import { shiftRosterService as service } from '../../services/employee/employee.shiftRoster.service.js';
import type { ShiftRosterQuery } from '../../validators/employee/employee.shiftRoster.validator.js';

const actor = async (req: Request) => ({ userId: req.user!.id, access: await loadAccess(req), ip: req.ip ?? null });

/** HTTP layer for /api/shift-roster. */
export const shiftRosterController = {
  /** Builds the roster grid for the requested date range and employees. */
  async list(req: Request, res: Response) {
    res.json(await service.list(await loadAccess(req), res.locals.query as ShiftRosterQuery));
  },
  /** Form data for editing the roster. */
  async options(req: Request, res: Response) {
    res.json(await service.options(await loadAccess(req)));
  },
  /** Sets or clears the roster for one employee on a day or range (today or later only). */
  async edit(req: Request, res: Response) {
    res.json(await service.edit(await actor(req), req.body));
  },
  /** CSV export of the roster grid. */
  async exportCsv(req: Request, res: Response) {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="shift-roster.csv"');
    res.send(await service.exportCsv(await loadAccess(req), res.locals.query as ShiftRosterQuery));
  },
};
