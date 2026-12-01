import type { Request, Response } from 'express';
import bookingService from '../services/booking.service.js';
import type { AdminReservationQuery } from '../validators/booking.validator.js';

export const bookingController = {
  /** POST /api/bookings { eventId, seatIds } */
  async create(req: Request, res: Response) {
    res.status(201).json({ booking: await bookingService.confirm(req.user!.id, req.body) });
  },

  /** GET /api/bookings: the signed-in user's bookings, newest first */
  async listMine(req: Request, res: Response) {
    res.json({ bookings: await bookingService.listMine(req.user!.id) });
  },

  async get(req: Request, res: Response) {
    res.json({ booking: await bookingService.get(String(req.params.id), req.user!) });
  },

  async cancel(req: Request, res: Response) {
    res.json({ booking: await bookingService.cancel(String(req.params.id), req.user!.id) });
  },

  /** GET /api/admin/reservations?eventId=&status= (values checked by validateQuery) */
  async listAll(req: Request, res: Response) {
    const { eventId, status } = req.query as AdminReservationQuery;
    res.json({ reservations: await bookingService.listAll({ eventId, status }) });
  },
};

export default bookingController;
