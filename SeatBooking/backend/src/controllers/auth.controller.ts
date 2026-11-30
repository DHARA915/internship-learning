import type { Request, Response } from 'express';
import authService from '../services/auth.service.js';

export const authController = {
  async register(req: Request, res: Response) {
    res.status(201).json(await authService.register(req.body));
  },

  async login(req: Request, res: Response) {
    res.json(await authService.login(req.body));
  },

  async me(req: Request, res: Response) {
    res.json({ user: await authService.me(req.user!.id) });
  },

  // JWTs are stateless: the client discards the token. (Revocation can be added later with a refresh-token table.)
  logout(_req: Request, res: Response) {
    res.status(204).end();
  },
};

export default authController;
