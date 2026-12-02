import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../constants/http.js';

export function notFound(req: Request, res: Response) {
  res.status(HTTP_STATUS.NOT_FOUND).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}
