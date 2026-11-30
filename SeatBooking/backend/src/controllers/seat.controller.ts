import type { Request, Response } from 'express';
import seatService from '../services/seat.service.js';

export const seatController = {
  /** GET /api/events/:id/seats (public; marks the caller's own holds when signed in) */
  async availability(req: Request, res: Response) {
    res.json(await seatService.availability(String(req.params.id), req.user?.id));
  },

  /** POST /api/events/:id/holds { seatId } */
  async hold(req: Request, res: Response) {
    const hold = await seatService.hold(String(req.params.id), req.body.seatId, req.user!.id);
    res.status(hold.created ? 201 : 200).json({ hold: { seatId: hold.seatId, label: hold.label, expiresAt: hold.expiresAt } });
  },

  /** DELETE /api/events/:id/holds/:seatId */
  async release(req: Request, res: Response) {
    await seatService.release(String(req.params.id), String(req.params.seatId), req.user!.id);
    res.status(204).end();
  },

  /** GET /api/events/:id/holds/me */
  async mine(req: Request, res: Response) {
    res.json({ hold: await seatService.myHolds(String(req.params.id), req.user!.id) });
  },
};

export default seatController;
