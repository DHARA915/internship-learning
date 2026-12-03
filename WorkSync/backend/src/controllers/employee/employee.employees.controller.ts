import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { AppError } from '../../utils/AppError.js';
import { employeeService } from '../../services/employee/employee.employees.service.js';
import type { EmployeeListQuery } from '../../types/employee/employee.employees.types.js';
import type { EmployeeInput } from '../../validators/employee/employee.employees.validator.js';

export const idParam = (req: Request) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw AppError.notFound('Employee not found');
  return id;
};

/** Signed-in user, for "who did it" in History / Notes / Documents. */
export const actor = (req: Request) => ({ id: req.user!.id, name: req.user!.fullName || req.user!.username });

/** HTTP layer for /api/employees. */
export const employeeController = {
  async list(_req: Request, res: Response) {
    res.json(await employeeService.list(res.locals.query as EmployeeListQuery));
  },
  async ids(_req: Request, res: Response) {
    res.json({ ids: await employeeService.listIds(res.locals.query as EmployeeListQuery) });
  },
  async exportCsv(req: Request, res: Response) {
    const ids = typeof req.query.ids === 'string' ? req.query.ids.split(',').map(Number).filter(Number.isInteger) : undefined;
    const csv = await employeeService.exportCsv(res.locals.query as EmployeeListQuery, ids);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="employees.csv"');
    res.send(csv);
  },
  async nextBadge(_req: Request, res: Response) {
    res.json({ badge_id: await employeeService.nextBadgeId() });
  },
  async get(req: Request, res: Response) {
    res.json(await employeeService.get(idParam(req)));
  },
  async create(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json(await employeeService.create(req.body as EmployeeInput));
  },
  async update(req: Request, res: Response) {
    res.json(await employeeService.update(idParam(req), req.body as EmployeeInput, actor(req)));
  },
  async archive(req: Request, res: Response) {
    const { ids, is_active } = req.body as { ids: number[]; is_active: boolean };
    res.json(await employeeService.setActive(ids, is_active));
  },
  async remove(req: Request, res: Response) {
    res.json(await employeeService.remove([idParam(req)]));
  },
  async uploadPhoto(req: Request, res: Response) {
    res.json(await employeeService.setPhoto(idParam(req), req.file!));
  },
  async removePhoto(req: Request, res: Response) {
    res.json(await employeeService.removePhoto(idParam(req)));
  },
  async bulkRemove(req: Request, res: Response) {
    res.json(await employeeService.remove((req.body as { ids: number[] }).ids));
  },
};
