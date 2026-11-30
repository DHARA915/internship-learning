import type { Request, Response } from 'express';
import venueService from '../services/venue.service.js';

export const venueController = {
  async list(_req: Request, res: Response) {
    res.json({ venues: await venueService.list() });
  },

  async get(req: Request, res: Response) {
    res.json({ venue: await venueService.get(String(req.params.id)) });
  },

  async create(req: Request, res: Response) {
    res.status(201).json({ venue: await venueService.create(req.body) });
  },

  async update(req: Request, res: Response) {
    res.json({ venue: await venueService.update(String(req.params.id), req.body) });
  },

  async remove(req: Request, res: Response) {
    await venueService.remove(String(req.params.id));
    res.status(204).end();
  },
};

export default venueController;