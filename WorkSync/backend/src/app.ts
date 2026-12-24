import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { apiRouter } from './routes/index.js';
import { notFound } from './middlewares/notFound.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { apiLimiter } from './middlewares/rateLimiter.js';
import { authenticate } from './middlewares/authenticate.js';
import { requirePasswordChanged } from './middlewares/authorize.js';
import { uploadAccess } from './middlewares/uploadAccess.js';
import { UPLOAD_ROOT } from './config/uploads.js';
import { serveFromBucket } from './middlewares/serveFromBucket.js';

/** Builds the Express app (no listening) so tests can use it with supertest. */
export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  if (env.TRUST_PROXY) app.set('trust proxy', env.TRUST_PROXY);
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGIN.split(',').map((origin) => origin.trim()), credentials: true }));
  app.use(compression());
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(pinoHttp({ logger, autoLogging: env.NODE_ENV !== 'test' }));

  // Before the limit: a host that gets "too many requests" from its health check would take the server for broken and restart it.
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', uptime: Math.round(process.uptime()), timestamp: new Date().toISOString() });
  });
  app.use('/api', apiLimiter);
  app.use('/api', apiRouter);
  // Uploaded files — signed-in users only; contracts and documents also need a permission that reaches the employee.
  app.use('/uploads', authenticate, requirePasswordChanged, uploadAccess, express.static(UPLOAD_ROOT, {
    index: false, dotfiles: 'deny', maxAge: '7d',
    setHeaders: (res) => res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'"),
  }), serveFromBucket);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
