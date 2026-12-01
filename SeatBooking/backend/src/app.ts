import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { pinoHttp } from 'pino-http';
import pool from './config/db.js';
import redis from './config/redis.js';
import logger from './config/logger.js';
import { env } from './config/env.js';
import errorHandler from './middleware/error.middleware.js';
import notFound from './middleware/notFound.middleware.js';
import ipRateLimiter from './middleware/rateLimiter.middleware.js';
import authenticate from './middleware/auth.middleware.js';
import authorize from './middleware/role.middleware.js';

import authRoutes from './routes/auth.routes.js';
import venueRoutes from './routes/venue.routes.js';
import seatMapRoutes from './routes/seatMap.routes.js';
import eventRoutes from './routes/event.routes.js';
import adminEventRoutes from './routes/adminEvent.routes.js';
import bookingRoutes from './routes/booking.routes.js';
import adminReservationRoutes from './routes/adminReservation.routes.js';
import adminDashboardRoutes from './routes/adminDashboard.routes.js';


const app = express();

// Security middleware
app.use(helmet());

// Enable Cross-Origin Resource Sharing
app.use(cors({ origin: env.CLIENT_URL, credentials: true }));

app.use(compression());

// Parse incoming JSON requests
app.use(express.json({ limit: '1mb' }));

// Parse URL-encoded request bodies
app.use(express.urlencoded({ extended: true }));

// Parse cookies
app.use(cookieParser());

// HTTP request logging
app.use(pinoHttp({ logger }));

// IP rate limiting (Redis-backed when REDIS_URL is set, in memory otherwise)
app.use(ipRateLimiter);

// Health check API
app.get('/health', async (_req, res) => {
  const health = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    services: { postgres: 'unknown', redis: 'unknown' },
  };

  try {
    await pool.query('SELECT 1');
    health.services.postgres = 'connected';
  } catch {
    health.services.postgres = 'disconnected';
    health.status = 'error';
  }

  if (!redis) {
    health.services.redis = 'not configured';
  } else {
    try {
      await redis.ping();
      health.services.redis = 'connected';
    } catch {
      health.services.redis = 'disconnected';
      health.status = 'error';
    }
  }

  res.status(health.status === 'ok' ? 200 : 503).json(health);
});

// ========================= API ROUTES =========================================================

// Routes 
app.use('/api/auth', authRoutes);
app.use('/api/events', eventRoutes); // public: published events
app.use('/api/bookings', authenticate, bookingRoutes); // signed-in users: their own bookings

// ----------- ADMIN ROUTES----------------
app.use('/api/venues', authenticate, authorize('admin'), venueRoutes); // admin only
app.use('/api/seat-maps', authenticate, authorize('admin'), seatMapRoutes); // admin only
app.use('/api/admin/events', authenticate, authorize('admin'), adminEventRoutes); // admin only
app.use('/api/admin/reservations', authenticate, authorize('admin'), adminReservationRoutes); // admin only
app.use('/api/admin/dashboard', authenticate, authorize('admin'), adminDashboardRoutes); // admin only

// ==============================================================================

// Basic welcome route
app.get('/', (_req, res) => {
  res.status(200).json({ success: true, message: 'Event Booking API is running' });
});

app.use(notFound);

// Error Handling Middleware must be last
app.use(errorHandler);

export default app;
