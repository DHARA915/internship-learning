import type { Request, Response } from 'express';
import { loadAccess } from '../../middlewares/authorize.js';
import { lookupService } from '../../services/employee/employee.lookup.service.js';
import type { CreateLookupInput, PeopleQuery } from '../../validators/employee/employee.lookup.validator.js';

/** HTTP layer for shared lookup data (department/job position/job role creation, scoped people pickers). */
export const lookupController = {
  /** Creates a lookup value ("Create New …" in a dropdown). */
  async create(req: Request, res: Response) {
    res.status(201).json(await lookupService.create(String(req.params.type), req.body as CreateLookupInput));
  },
  /** People a page's picker/filter may offer, inside the viewer's scope for the given permission. */
  async people(req: Request, res: Response) {
    res.json(await lookupService.people(await loadAccess(req), (res.locals.query as PeopleQuery).permission));
  },
  /** Department / job position / job role lists. */
  async employee(_req: Request, res: Response) {
    res.json(await lookupService.employeeLookups());
  },
};
