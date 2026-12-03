import type { AuthUser } from './auth/auth.types.js';
import type { ResolvedAccess } from './access/access.types.js';

declare global {
  namespace Express {
    interface Request {
      /** Set by the `authenticate` middleware for signed-in requests. */
      user?: AuthUser;
      /** Resolved permissions; set by `authorize` / `loadAccess` on first use. */
      access?: ResolvedAccess;
    }
  }
}

export {};
