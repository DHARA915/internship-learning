import type { Request, Response } from 'express';
import { lookupService } from '../services/lookup.service.js';

export const lookupController = {
  async employee(_req: Request, res: Response) {
    res.json(await lookupService.employeeLookups());
  },
};
