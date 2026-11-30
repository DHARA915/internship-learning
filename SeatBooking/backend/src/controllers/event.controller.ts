import type { Request, Response } from 'express';
import eventService from '../services/event.service.js';
import type { AdminEventListQuery, PublicEventListQuery } from '../validators/event.validator.js';

// query values were checked by validateQuery, so these casts are safe
const adminQuery = (req: Request) => req.query as AdminEventListQuery;
const publicQuery = (req: Request) => req.query as PublicEventListQuery;

export const eventController = {
  /* ---------- public: /api/events ---------- */

  async listPublished(req: Request, res: Response) {
    const { q, city } = publicQuery(req);
    res.json({ events: await eventService.listPublished({ q: q || undefined, city: city || undefined }) });
  },

  async getPublished(req: Request, res: Response) {
    res.json({ event: await eventService.getPublished(String(req.params.id)) });
  },

  /* ---------- admin: /api/admin/events ---------- */

  async list(req: Request, res: Response) {
    const { status, venueId } = adminQuery(req);
    res.json({ events: await eventService.list({ status, venueId }) });
  },

  async get(req: Request, res: Response) {
    res.json({ event: await eventService.get(String(req.params.id)) });
  },

  async create(req: Request, res: Response) {
    res.status(201).json({ event: await eventService.create(req.body) });
  },

  async update(req: Request, res: Response) {
    res.json({ event: await eventService.update(String(req.params.id), req.body) });
  },

  async publish(req: Request, res: Response) {
    res.json({ event: await eventService.publish(String(req.params.id)) });
  },

  async cancel(req: Request, res: Response) {
    res.json({ event: await eventService.cancel(String(req.params.id)) });
  },

  async remove(req: Request, res: Response) {
    await eventService.remove(String(req.params.id));
    res.status(204).end();
  },
};

export default eventController;
