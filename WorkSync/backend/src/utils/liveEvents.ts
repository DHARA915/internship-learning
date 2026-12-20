import { EventEmitter } from 'node:events';
import type { RequestHandler } from 'express';

/**
 * Live updates (Server-Sent Events): a module publishes "something changed" on a topic and every open page
 * subscribed to it refetches its own list. Only the topic name is sent, never data, so each user still gets
 * just what their permissions allow when they refetch. One process; enough for a single API server.
 */
/** Topics, one per module that streams live changes. */
export const LIVE_TOPICS = { shiftRequests: 'shift_requests', policies: 'policies', workTypeRequests: 'work_type_requests', documentRequests: 'document_requests',
  rotatingShifts: 'rotating_shifts', rotatingWorkTypes: 'rotating_work_types', shiftRoster: 'shift_roster', attendance: 'attendance', assets: 'assets', recruitment: 'recruitment', payroll: 'payroll', project: 'project' } as const;

const bus = new EventEmitter();
bus.setMaxListeners(0);

const HEARTBEAT_MS = 25_000;

export const liveEvents = {
  publish(topic: string) {
    bus.emit(topic);
  },

  /** GET handler that streams `change` events for a topic until the browser disconnects. */
  stream(topic: string): RequestHandler {
    return (req, res) => {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        // no-transform: the compression middleware leaves the stream alone, so events arrive at once.
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      res.write('retry: 5000\n\n');
      const send = () => res.write(`event: change\ndata: ${JSON.stringify({ topic })}\n\n`);
      const ping = setInterval(() => res.write(': ping\n\n'), HEARTBEAT_MS);
      bus.on(topic, send);
      req.on('close', () => {
        clearInterval(ping);
        bus.off(topic, send);
      });
    };
  },

  /**
   * One stream for several topics. A page used to open one stream per topic, and browsers allow only 6 connections
   * to a site, so a second open tab (or a busy page) left no room for ordinary requests ("Network error").
   * `resolve` says which of the asked topics this person may follow; each event carries its topic name.
   */
  streamMany(resolve: (req: Parameters<RequestHandler>[0]) => Promise<string[]>): RequestHandler {
    return (req, res, next) => {
      let closed = false;
      const cleanups: (() => void)[] = [];
      req.on('close', () => { closed = true; cleanups.forEach((cleanup) => cleanup()); });
      resolve(req).then((topics) => {
        if (closed) return;
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
        res.write('retry: 5000\n\n');
        const ping = setInterval(() => res.write(': ping\n\n'), HEARTBEAT_MS);
        cleanups.push(() => clearInterval(ping));
        for (const topic of new Set(topics)) {
          const send = () => res.write(`event: change\ndata: ${JSON.stringify({ topic })}\n\n`);
          bus.on(topic, send);
          cleanups.push(() => bus.off(topic, send));
        }
      }).catch(next);
    };
  },

  /** Router middleware: publishes the topic after every successful change (non-GET request). */
  publishOnChange(topic: string): RequestHandler {
    return (req, res, next) => {
      if (req.method !== 'GET') res.on('finish', () => { if (res.statusCode < 400) bus.emit(topic); });
      next();
    };
  },
};
