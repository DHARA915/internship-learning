import type { AuthUser } from './auth/auth.types.js';

declare global {
  namespace Express {
    interface Request {
      /** Set by the `authenticate` middleware for signed-in requests. */
      user?: AuthUser;
    }
  }
}

export {};
