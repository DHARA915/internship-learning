import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { AppError } from '../../utils/AppError.js';
import { employeeService } from '../../services/employee/employee.employees.service.js';
import { loadAccess as acc } from '../../middlewares/authorize.js';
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
  /** Paged employee list in the viewer's scope. */
  async list(req: Request, res: Response) {
    res.json(await employeeService.list(await acc(req), res.locals.query as EmployeeListQuery));
  },
  /** Ids matching the current filters, for bulk "select all". */
  async ids(req: Request, res: Response) {
    res.json({ ids: await employeeService.listIds(await acc(req), res.locals.query as EmployeeListQuery) });
  },
  /** CSV export of the employee list (filtered, or a given set of ids). */
  async exportCsv(req: Request, res: Response) {
    const ids = typeof req.query.ids === 'string' ? req.query.ids.split(',').map(Number).filter(Number.isInteger) : undefined;
    const csv = await employeeService.exportCsv(await acc(req), res.locals.query as EmployeeListQuery, ids);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="employees.csv"');
    res.send(csv);
  },
  /** Next auto-generated badge id, for the Create form. */
  async nextBadge(_req: Request, res: Response) {
    res.json({ badge_id: await employeeService.nextBadgeId() });
  },
  /** Fetches one employee as the viewer may see it (hidden field groups blanked). */
  async get(req: Request, res: Response) {
    res.json(await employeeService.get(await acc(req), idParam(req)));
  },
  /** Creates an employee. */
  async create(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json(await employeeService.create(await acc(req), req.body as EmployeeInput));
  },
  /** Edits an employee, recording the changed fields to History. */
  async update(req: Request, res: Response) {
    res.json(await employeeService.update(await acc(req), idParam(req), req.body as EmployeeInput, actor(req)));
  },
  /** Archives or restores employees (archiving also disables their logins). */
  async archive(req: Request, res: Response) {
    const { ids, is_active } = req.body as { ids: number[]; is_active: boolean };
    res.json(await employeeService.setActive(await acc(req), ids, is_active));
  },
  /** Deletes one employee. */
  async remove(req: Request, res: Response) {
    res.json(await employeeService.remove(await acc(req), [idParam(req)]));
  },
  /** What deleting one employee would affect, for the delete-confirmation dialog. */
  async usage(req: Request, res: Response) {
    res.json(await employeeService.usage(await acc(req), [idParam(req)]));
  },
  /** What deleting several employees would affect, for the delete-confirmation dialog. */
  async bulkUsage(req: Request, res: Response) {
    res.json(await employeeService.usage(await acc(req), (req.body as { ids: number[] }).ids));
  },
  /** Uploads/replaces an employee's photo. */
  async uploadPhoto(req: Request, res: Response) {
    res.json(await employeeService.setPhoto(await acc(req), idParam(req), req.file!));
  },
  /** Removes an employee's photo. */
  async removePhoto(req: Request, res: Response) {
    res.json(await employeeService.removePhoto(await acc(req), idParam(req)));
  },
  /** Deletes several employees at once. */
  async bulkRemove(req: Request, res: Response) {
    res.json(await employeeService.remove(await acc(req), (req.body as { ids: number[] }).ids));
  },
};
