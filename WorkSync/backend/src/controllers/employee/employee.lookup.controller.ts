import type { Request, Response } from 'express';
import { loadAccess } from '../../middlewares/authorize.js';
import { lookupService } from '../../services/employee/employee.lookup.service.js';
import type { CreateLookupInput, PeopleQuery } from '../../validators/employee/employee.lookup.validator.js';

export const lookupController = {
  async create(req: Request, res: Response) {
    res.status(201).json(await lookupService.create(String(req.params.type), req.body as CreateLookupInput));
  },
  async people(req: Request, res: Response) {
    res.json(await lookupService.people(await loadAccess(req), (res.locals.query as PeopleQuery).permission));
  },
  async employee(_req: Request, res: Response) {
    res.json(await lookupService.employeeLookups());
  },
};
