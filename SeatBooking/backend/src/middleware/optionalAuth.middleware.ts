import type { RequestHandler } from 'express';
import { verifyAccessToken } from '../utils/jwt.js';

/**
 * For public routes that show extra data to signed-in users (e.g. "seats held by me").
 * Sets req.user when a valid Bearer token is sent; otherwise continues anonymously (never 401).
 */
export const optionalAuthenticate: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    try {
      const payload = verifyAccessToken(header.slice(7));
      req.user = { id: payload.sub, role: payload.role };
    } catch {
      // invalid / expired token on a public route: treat as anonymous
    }
  }
  next();
};

export default optionalAuthenticate;
