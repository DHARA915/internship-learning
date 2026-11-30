import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { z } from 'zod';
import { env } from '../config/env.js';
import logger from '../config/logger.js';
import { eventRoom, seatEvents } from './seatEvents.js';

const joinSchema = z.object({ eventId: z.uuid() });

/**
 * Socket.IO server. Seat maps are public, so anyone may watch an event:
 *   client -> 'event:join'  { eventId }   joins room event:<eventId>
 *   client -> 'event:leave' { eventId }
 *   server -> 'seat:update' SeatUpdate     (see seatEvents.ts)
 *   server -> 'event:changed' { eventId, reason }
 * With several backend instances, add @socket.io/redis-adapter so rooms span servers.
 */
export function createSocketServer(httpServer: HttpServer): Server {
  const io = new Server(httpServer, { cors: { origin: env.CLIENT_URL, credentials: true } });

  io.on('connection', (socket) => {
    socket.on('event:join', (payload: unknown, ack?: (r: { ok: boolean }) => void) => {
      const parsed = joinSchema.safeParse(payload);
      if (!parsed.success) return ack?.({ ok: false });
      void socket.join(eventRoom(parsed.data.eventId));
      ack?.({ ok: true });
    });
    socket.on('event:leave', (payload: unknown) => {
      const parsed = joinSchema.safeParse(payload);
      if (parsed.success) void socket.leave(eventRoom(parsed.data.eventId));
    });
  });

  seatEvents.attach(io);
  logger.debug('Socket.IO ready');
  return io;
}
