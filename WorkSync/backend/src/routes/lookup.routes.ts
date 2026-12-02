import { Router } from 'express';
import { lookupController } from '../controllers/lookup.controller.js';

/** /api/lookups (mounted behind `authenticate`). */
export const lookupRouter = Router();

lookupRouter.get('/employee', lookupController.employee);
