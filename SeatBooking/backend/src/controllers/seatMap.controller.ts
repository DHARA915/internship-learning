import type { Request, Response } from 'express';
import seatMapService from '../services/seatMap.service.js';

export const seatMapController = {
  async list(req: Request, res: Response) {
    const venueId = typeof req.query.venueId === 'string' ? req.query.venueId : undefined;
    res.json({ seatMaps: await seatMapService.list({ venueId }) });
  },

  async get(req: Request, res: Response) {
    res.json({ seatMap: await seatMapService.get(String(req.params.id)) });
  },

  async create(req: Request, res: Response) {
    res.status(201).json({ seatMap: await seatMapService.create(req.body) });
  },

  async update(req: Request, res: Response) {
    res.json({ seatMap: await seatMapService.update(String(req.params.id), req.body) });
  },

  async remove(req: Request, res: Response) {
    await seatMapService.remove(String(req.params.id));
    res.status(204).end();
  },
};

export default seatMapController;
