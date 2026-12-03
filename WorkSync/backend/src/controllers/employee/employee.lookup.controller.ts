import type { Request, Response } from 'express';
import { lookupService } from '../../services/employee/employee.lookup.service.js';
import type { CreateLookupInput } from '../../validators/employee/employee.lookup.validator.js';

export const lookupController = {
  async create(req: Request, res: Response) {
    res.status(201).json(await lookupService.create(String(req.params.type), req.body as CreateLookupInput));
  },
  async employee(_req: Request, res: Response) {
    res.json(await lookupService.employeeLookups());
  },
};
