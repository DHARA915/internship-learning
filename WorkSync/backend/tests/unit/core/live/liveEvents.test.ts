import { once } from 'node:events';
import { createServer, get, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterEach, describe, expect, it } from 'vitest';
import { liveEvents } from '../../../../src/utils/liveEvents.js';

let server: Server | undefined;
afterEach(() => server?.close());

/** A tiny app: GET /events streams the topic; POST /ok and /fail change something (the second one fails). */
async function start() {
  const app = express();
  app.use(liveEvents.publishOnChange('t'));
  app.get('/events', liveEvents.stream('t'));
  app.post('/ok', (_req, res) => { res.sendStatus(200); });
  app.post('/fail', (_req, res) => { res.sendStatus(422); });
  server = createServer(app).listen(0);
  await once(server, 'listening');
  return `http://localhost:${(server.address() as AddressInfo).port}`;
}

describe('liveEvents', () => {
  it('streams a change event after a successful change, not after a failed one', async () => {
    const base = await start();
    const chunks: string[] = [];
    const res = await new Promise<IncomingMessage>((resolve) => get(`${base}/events`, resolve));
    expect(res.headers['content-type']).toBe('text/event-stream');
    expect(res.headers['cache-control']).toContain('no-transform');
    res.setEncoding('utf8').on('data', (event: string) => chunks.push(event));
    await new Promise((resolve) => setTimeout(resolve, 50));

    await fetch(`${base}/fail`, { method: 'POST' });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(chunks.join('')).not.toContain('event: change');

    await fetch(`${base}/ok`, { method: 'POST' });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(chunks.join('')).toContain('event: change\ndata: {"topic":"t"}');
    res.destroy();
  });
});
